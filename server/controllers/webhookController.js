import crypto from 'crypto';
import ClassSession from '../models/ClassSession.js';
import ClassParticipantSession from '../models/ClassParticipantSession.js';
import ClassEventLog from '../models/ClassEventLog.js';
import { verifyLiveKitWebhook } from '../utils/livekit.js';
import { recalculateClassSessionMetrics } from '../utils/durationCalculator.js';
import { notifyTeacherAndAdmins } from '../utils/monitoringNotifications.js';
import { applyZomoWebhookStatus } from '../utils/zomoWhatsapp.js';

const parseEventDate = (createdAt) => {
  if (!createdAt) return new Date();
  const num = Number(createdAt);
  if (!Number.isFinite(num)) return new Date();
  // LiveKit createdAt is typically Unix seconds (10 digits)
  return new Date(num > 1e12 ? num : num * 1000);
};

const parseParticipantInfo = (participant) => {
  const identity = participant?.identity || '';
  let role = 'student';
  let userId = null;

  if (participant?.metadata) {
    try {
      const meta = JSON.parse(participant.metadata);
      if (meta.role) role = meta.role;
      if (meta.userId) userId = meta.userId;
    } catch (_) {}
  }

  if (!userId && identity.includes(':')) {
    const [idRole, idUser] = identity.split(':');
    if (['teacher', 'student', 'admin'].includes(idRole)) role = idRole;
    if (idUser) userId = idUser;
  }

  return { identity, role, userId, sid: participant?.sid || '' };
};

const TECHNICAL_DISCONNECT_REASONS = new Set([
  'SIGNAL_CLOSE',
  'STATE_MISMATCH',
  'JOIN_FAILURE',
  'CONNECTION_TIMEOUT',
  'DUPLICATE_IDENTITY',
  'SERVER_SHUTDOWN',
  'UNKNOWN_REASON',
]);

/**
 * POST /api/webhooks/livekit
 * Verifies LiveKit webhook signatures and processes lifecycle events idempotently.
 */
export const handleLiveKitWebhook = async (req, res) => {
  try {
    const rawBody = req.rawBody;
    const authHeader = req.get('Authorization');

    if (!rawBody || !authHeader) {
      return res.status(401).json({ message: 'Missing webhook signature or payload.' });
    }

    let event;
    try {
      event = await verifyLiveKitWebhook(rawBody, authHeader);
    } catch (verifyErr) {
      console.error('LiveKit webhook signature verification failed:', verifyErr.message);
      await notifyTeacherAndAdmins({
        io: req.app.get('io'),
        adminNotify: true,
        title: 'LiveKit Webhook Verification Failed',
        message: 'An unverified LiveKit monitoring webhook event was rejected.',
        type: 'monitoring',
        adminLink: '/admin/monitoring',
      });
      return res.status(401).json({ message: 'Invalid webhook signature.' });
    }

    const roomName = event.room?.name || '';
    const session = roomName ? await ClassSession.findOne({ livekitRoomId: roomName }) : null;
    if (!session) {
      return res.status(200).json({ received: true, ignored: 'Room not linked to a Ruzann class session' });
    }

    // Idempotency check by LiveKit event.id
    if (event.id) {
      const existing = await ClassEventLog.findOne({ webhookEventId: event.id });
      if (existing) {
        return res.status(200).json({ received: true, duplicate: true });
      }
    }

    const eventTimestamp = parseEventDate(event.createdAt);
    const eventType = event.event;
    const pInfo = event.participant ? parseParticipantInfo(event.participant) : null;

    // Persist immutable raw event log
    await ClassEventLog.create({
      classSessionId: session._id,
      webhookEventId: event.id || undefined,
      eventType,
      participantId: pInfo?.identity || '',
      eventTimestamp,
      eventSource: 'livekit_webhook',
      verified: true,
      metadata: {
        roomSid: event.room?.sid || '',
        roomName,
        participantSid: pInfo?.sid || '',
        participantRole: pInfo?.role || '',
        disconnectReason: event.participant?.disconnectReason || '',
        numParticipants: event.numParticipants,
      },
    });

    if (eventType === 'room_started') {
      if (!session.actualStart) session.actualStart = eventTimestamp;
      if (session.status === 'scheduled') session.status = 'live';
      session.trackingStatus = 'in_progress';
      await session.save();
    } else if (eventType === 'participant_joined' && pInfo) {
      await ClassParticipantSession.create({
        classSessionId: session._id,
        userId: pInfo.userId || undefined,
        role: pInfo.role,
        participantIdentity: pInfo.identity || `unknown-${Date.now()}`,
        participantSid: pInfo.sid,
        joinTime: eventTimestamp,
      });

      if (pInfo.role === 'teacher') {
        await recalculateClassSessionMetrics(session._id, { finalize: false, livekitConfigured: true });
      }
    } else if (eventType === 'participant_left' && pInfo) {
      const disconnectReason = String(event.participant?.disconnectReason || 'CLIENT_INITIATED');
      const isTech = TECHNICAL_DISCONNECT_REASONS.has(disconnectReason.toUpperCase());

      let openSession = null;
      if (pInfo.sid) {
        openSession = await ClassParticipantSession.findOne({
          classSessionId: session._id,
          participantSid: pInfo.sid,
          leaveTime: { $exists: false },
        }).sort({ joinTime: -1 });
      }
      if (!openSession && pInfo.identity) {
        openSession = await ClassParticipantSession.findOne({
          classSessionId: session._id,
          participantIdentity: pInfo.identity,
          leaveTime: { $exists: false },
        }).sort({ joinTime: -1 });
      }

      if (openSession) {
        openSession.leaveTime = eventTimestamp;
        openSession.disconnectReason = disconnectReason;
        openSession.isTechnicalDisconnect = isTech;
        openSession.connectedDuration = Math.max(
          0,
          Math.round(((eventTimestamp.getTime() - openSession.joinTime.getTime()) / 60000) * 10) / 10
        );
        await openSession.save();
      }

      if (pInfo.role === 'teacher') {
        await recalculateClassSessionMetrics(session._id, { finalize: false, livekitConfigured: true });
      }
    } else if (eventType === 'room_finished') {
      const openSessions = await ClassParticipantSession.find({
        classSessionId: session._id,
        leaveTime: { $exists: false },
      });

      for (const ps of openSessions) {
        ps.leaveTime = eventTimestamp;
        ps.disconnectReason = ps.disconnectReason || 'ROOM_FINISHED';
        ps.connectedDuration = Math.max(
          0,
          Math.round(((eventTimestamp.getTime() - ps.joinTime.getTime()) / 60000) * 10) / 10
        );
        await ps.save();
      }

      session.actualEnd = eventTimestamp;
      if (session.status !== 'cancelled') session.status = 'completed';
      await session.save();

      const result = await recalculateClassSessionMetrics(session._id, { finalize: true, livekitConfigured: true });
      const updated = result?.session;
      if (updated && updated.durationShortfall > 0) {
        await notifyTeacherAndAdmins({
          io: req.app.get('io'),
          teacherId: updated.teacher,
          adminNotify: true,
          title: `Class Duration Shortfall: ${updated.title}`,
          message: `Verified connected duration: ${updated.actualTeacherDuration}/${updated.scheduledDuration} mins (Shortfall: ${updated.durationShortfall} mins). Pending Super Admin review.`,
          type: 'monitoring',
          teacherLink: '/teacher/class-performance',
          adminLink: '/admin/monitoring',
        });
      }
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('LiveKit webhook processing error:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /api/webhooks/zomo
 * Supports Meta/ZoMo webhook hub challenge verification.
 */
export const verifyZomoWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expected = process.env.ZOMO_WEBHOOK_SECRET || '';

  if (mode === 'subscribe' && (!expected || token === expected)) {
    return res.status(200).send(challenge || 'OK');
  }
  return res.status(403).json({ message: 'Webhook verification failed.' });
};

/**
 * POST /api/webhooks/zomo
 * Receives ZoMo message delivery/read/failed status webhooks and updates WhatsAppMessageLog.
 */
export const handleZomoWebhook = async (req, res) => {
  try {
    const secret = (process.env.ZOMO_WEBHOOK_SECRET || '').trim();
    if (secret) {
      const providedToken =
        req.get('x-webhook-secret') ||
        req.get('x-api-key') ||
        (req.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
      const sig256 = req.get('x-hub-signature-256');

      let verified = providedToken && providedToken === secret;
      if (!verified && sig256 && req.rawBody) {
        const expectedSig = 'sha256=' + crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
        verified = sig256 === expectedSig;
      }

      if (!verified) {
        return res.status(401).json({ message: 'Invalid ZoMo webhook signature or secret.' });
      }
    }

    const result = await applyZomoWebhookStatus(req.body);
    res.status(200).json({ received: true, ...result });
  } catch (error) {
    console.error('ZoMo webhook error:', error.message);
    res.status(500).json({ message: error.message });
  }
};
