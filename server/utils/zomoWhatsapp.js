import WhatsAppMessageLog from '../models/WhatsAppMessageLog.js';
import PlatformSettings from '../models/PlatformSettings.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import Batch from '../models/Batch.js';
import { emitNotification } from './helpers.js';

export const getZomoConfig = () => {
  const baseUrl = (process.env.ZOMO_API_BASE_URL || 'https://api.zomoapi.com').replace(/\/+$/, '');
  const sendEndpoint = process.env.ZOMO_SEND_ENDPOINT || '/api/whatsapp/send';
  const apiKey = (process.env.ZOMO_API_KEY || '').trim();
  const authHeader = process.env.ZOMO_AUTH_HEADER || 'Authorization';
  const authPrefix = process.env.ZOMO_AUTH_PREFIX ?? 'Bearer';
  const wabaName = process.env.ZOMO_WABA_NAME || 'Ruzann';
  const senderNumber = (process.env.ZOMO_SENDER_NUMBER || '919960559894').replace(/[^\d]/g, '');

  return {
    baseUrl,
    sendEndpoint,
    fullSendUrl: `${baseUrl}${sendEndpoint.startsWith('/') ? sendEndpoint : `/${sendEndpoint}`}`,
    apiKey,
    authHeader,
    authPrefix,
    wabaName,
    senderNumber,
    configured: Boolean(apiKey && baseUrl),
  };
};

export const isZomoConfigured = () => getZomoConfig().configured;

/**
 * Normalizes phone number into international digit format (e.g. 919960559894).
 */
export const formatInternationalPhone = (raw = '') => {
  const digits = String(raw).replace(/[^\d]/g, '');
  if (!digits) return '';
  // Default 10-digit local numbers to India (+91)
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
};

/**
 * Builds documented WhatsApp / ZoMo payload for all 7 supported message types.
 */
export const buildZomoPayload = ({
  to,
  from,
  type = 'text',
  text = '',
  mediaUrl = '',
  mediaUrls = [],
  filename = '',
  caption = '',
  location = null,
}) => {
  const base = {
    to,
    ...(from ? { from } : {}),
    type,
  };

  switch (type) {
    case 'text':
      return {
        ...base,
        message: text,
        text: { body: text },
      };
    case 'image':
      return {
        ...base,
        mediaUrl,
        caption: caption || text,
        image: { link: mediaUrl, caption: caption || text },
      };
    case 'document':
      return {
        ...base,
        mediaUrl,
        filename: filename || 'document.pdf',
        caption: caption || text,
        document: { link: mediaUrl, filename: filename || 'document.pdf', caption: caption || text },
      };
    case 'audio':
      return {
        ...base,
        mediaUrl,
        audio: { link: mediaUrl },
      };
    case 'video':
      return {
        ...base,
        mediaUrl,
        caption: caption || text,
        video: { link: mediaUrl, caption: caption || text },
      };
    case 'media_urls':
      return {
        ...base,
        mediaUrls,
        caption: caption || text,
      };
    case 'location':
      return {
        ...base,
        location: {
          latitude: String(location?.latitude || ''),
          longitude: String(location?.longitude || ''),
          name: location?.name || '',
          address: location?.address || '',
        },
      };
    default:
      return { ...base, message: text, text: { body: text } };
  }
};

const alertAdminsOnFailure = async ({ io, recipientPhone, category, errorMessage }) => {
  if (category === 'admin_whatsapp_failure') return;
  try {
    const notif = await Notification.create({
      title: 'WhatsApp Message Delivery Failed',
      message: `Failed sending (${category}) to ${recipientPhone}: ${errorMessage}`,
      type: 'system',
      targetType: 'role',
      targetRole: 'admin',
      link: '/admin/whatsapp',
    });
    emitNotification(io, notif);
  } catch (_) {}
};

/**
 * Sends a single WhatsApp message via ZoMo API (POST https://api.zomoapi.com/api/whatsapp/send)
 * and persists a full audit log in WhatsAppMessageLog.
 */
export const sendWhatsAppMessage = async ({
  recipientUser = null,
  recipientName = '',
  recipientPhone,
  recipientRole = 'other',
  messageType = 'text',
  category = 'manual',
  templateName = '',
  text = '',
  mediaUrl = '',
  mediaUrls = [],
  filename = '',
  location = null,
  sentBy = null,
  batch = null,
  course = null,
  idempotencyKey = '',
  io = null,
}) => {
  const normalizedPhone = formatInternationalPhone(recipientPhone);
  if (!normalizedPhone) {
    return { skipped: true, reason: 'Missing or invalid phone number' };
  }

  // Duplicate notification prevention
  if (idempotencyKey) {
    const existing = await WhatsAppMessageLog.findOne({ idempotencyKey });
    if (existing && ['sent', 'delivered', 'read'].includes(existing.status)) {
      return { duplicate: true, log: existing };
    }
  }

  const cfg = getZomoConfig();
  const log = await WhatsAppMessageLog.create({
    idempotencyKey: idempotencyKey || undefined,
    recipientUser: recipientUser || undefined,
    recipientName,
    recipientPhone: normalizedPhone,
    recipientRole,
    messageType,
    category,
    templateName,
    content: text,
    mediaUrl,
    mediaUrls,
    filename,
    location: location || undefined,
    status: 'queued',
    sentBy: sentBy || undefined,
    batch: batch || undefined,
    course: course || undefined,
    statusHistory: [{ status: 'queued', timestamp: new Date() }],
  });

  if (!cfg.configured) {
    log.status = 'failed';
    log.failedAt = new Date();
    log.errorMessage = 'ZoMo WhatsApp API credentials (ZOMO_API_KEY) are not configured on the backend.';
    log.statusHistory.push({ status: 'failed', timestamp: new Date(), raw: { error: log.errorMessage } });
    await log.save();
    return { success: false, log, error: log.errorMessage };
  }

  const payload = buildZomoPayload({
    to: normalizedPhone,
    from: cfg.senderNumber,
    type: messageType,
    text,
    mediaUrl,
    mediaUrls,
    filename,
    caption: text,
    location,
  });

  const authValue = cfg.authPrefix ? `${cfg.authPrefix} ${cfg.apiKey}` : cfg.apiKey;

  try {
    const response = await fetch(cfg.fullSendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [cfg.authHeader]: authValue,
      },
      body: JSON.stringify(payload),
    });

    let data = {};
    const rawText = await response.text();
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch (_) {
      data = { rawText };
    }

    if (!response.ok || data.success === false) {
      const errMsg = data.message || data.error?.message || `ZoMo API responded with HTTP ${response.status}`;
      log.status = 'failed';
      log.failedAt = new Date();
      log.errorMessage = errMsg;
      log.providerResponse = data;
      log.statusHistory.push({ status: 'failed', timestamp: new Date(), raw: data });
      await log.save();
      await alertAdminsOnFailure({ io, recipientPhone: normalizedPhone, category, errorMessage: errMsg });
      return { success: false, log, error: errMsg };
    }

    const externalId =
      data.messageId ||
      data.id ||
      data.data?.messageId ||
      data.data?.id ||
      data.messages?.[0]?.id ||
      '';

    log.messageId = externalId ? String(externalId) : undefined;
    log.status = 'sent';
    log.providerResponse = data;
    log.statusHistory.push({ status: 'sent', timestamp: new Date(), raw: data });
    await log.save();
    return { success: true, log };
  } catch (err) {
    log.status = 'failed';
    log.failedAt = new Date();
    log.errorMessage = err.message || 'Network error calling ZoMo API';
    log.statusHistory.push({ status: 'failed', timestamp: new Date(), raw: { error: err.message } });
    await log.save();
    await alertAdminsOnFailure({ io, recipientPhone: normalizedPhone, category, errorMessage: log.errorMessage });
    return { success: false, log, error: log.errorMessage };
  }
};

/**
 * Automated event dispatcher respecting PlatformSettings.whatsappNotificationsEnabled,
 * user consent (whatsappOptIn), per-category preferences, and phone deduplication.
 */
export const dispatchAutomatedWhatsApp = async ({
  userIds = [],
  batchId = null,
  role = null,
  category,
  preferenceKey = 'classes',
  text,
  batch = null,
  course = null,
  idempotencyPrefix = '',
  sentBy = null,
  io = null,
}) => {
  try {
    const settings = await PlatformSettings.findOne().select('whatsappNotificationsEnabled');
    if (!settings?.whatsappNotificationsEnabled) return [];

    const targetIdSet = new Set(userIds.filter(Boolean).map(String));

    if (batchId) {
      const b = await Batch.findById(batchId).select('students teachers');
      if (b) {
        (b.students || []).forEach((s) => targetIdSet.add(String(s)));
      }
    }

    const query = {
      isActive: true,
      whatsappOptIn: true,
      phone: { $ne: '' },
    };

    if (role) {
      query.role = role;
      if (targetIdSet.size > 0) query._id = { $in: Array.from(targetIdSet) };
    } else if (targetIdSet.size > 0) {
      query._id = { $in: Array.from(targetIdSet) };
    } else {
      return [];
    }

    const users = await User.find(query).select('name phone role whatsappOptIn whatsappPreferences');
    const seenPhones = new Set();
    const results = [];

    for (const u of users) {
      if (preferenceKey && u.whatsappPreferences && u.whatsappPreferences[preferenceKey] === false) {
        continue;
      }
      const phone = formatInternationalPhone(u.phone);
      if (!phone || seenPhones.has(phone)) continue;
      seenPhones.add(phone);

      const res = await sendWhatsAppMessage({
        recipientUser: u._id,
        recipientName: u.name,
        recipientPhone: phone,
        recipientRole: u.role,
        messageType: 'text',
        category,
        text,
        sentBy,
        batch: batch || batchId || undefined,
        course: course || undefined,
        idempotencyKey: idempotencyPrefix ? `${idempotencyPrefix}:${u._id}` : '',
        io,
      });
      results.push(res);
    }

    return results;
  } catch (err) {
    console.warn('Automated WhatsApp dispatch error:', err.message);
    return [];
  }
};

/**
 * Updates WhatsAppMessageLog from incoming ZoMo webhook status events.
 */
export const applyZomoWebhookStatus = async (payload) => {
  const events = [];

  // Support both Meta-style statuses[] wrapper and flat ZoMo status payload
  if (Array.isArray(payload?.entry)) {
    for (const entry of payload.entry) {
      for (const change of entry.changes || []) {
        for (const st of change.value?.statuses || []) {
          events.push({
            messageId: st.id,
            status: st.status,
            timestamp: st.timestamp ? new Date(Number(st.timestamp) * 1000) : new Date(),
            error: st.errors?.[0]?.message || '',
            raw: st,
          });
        }
      }
    }
  } else if (Array.isArray(payload?.statuses)) {
    for (const st of payload.statuses) {
      events.push({
        messageId: st.id || st.messageId,
        status: st.status,
        timestamp: st.timestamp ? new Date(Number(st.timestamp) * 1000) : new Date(),
        error: st.error || st.errors?.[0]?.message || '',
        raw: st,
      });
    }
  } else if (payload?.messageId || payload?.id || payload?.wamid) {
    events.push({
      messageId: payload.messageId || payload.id || payload.wamid,
      status: payload.status || payload.event,
      timestamp: payload.timestamp ? new Date(payload.timestamp) : new Date(),
      error: payload.error || payload.errorMessage || '',
      raw: payload,
    });
  }

  let updatedCount = 0;
  for (const ev of events) {
    if (!ev.messageId || !ev.status) continue;
    const normalizedStatus = String(ev.status).toLowerCase();
    if (!['sent', 'delivered', 'read', 'failed'].includes(normalizedStatus)) continue;

    const log = await WhatsAppMessageLog.findOne({ messageId: String(ev.messageId) });
    if (!log) continue;

    log.status = normalizedStatus;
    if (normalizedStatus === 'delivered' && !log.deliveredAt) log.deliveredAt = ev.timestamp;
    if (normalizedStatus === 'read' && !log.readAt) log.readAt = ev.timestamp;
    if (normalizedStatus === 'failed') {
      log.failedAt = ev.timestamp;
      if (ev.error) log.errorMessage = ev.error;
    }
    log.statusHistory.push({ status: normalizedStatus, timestamp: ev.timestamp, raw: ev.raw });
    await log.save();
    updatedCount += 1;
  }

  return { processed: events.length, updatedCount };
};
