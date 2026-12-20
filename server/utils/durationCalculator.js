import ClassSession from '../models/ClassSession.js';
import ClassParticipantSession from '../models/ClassParticipantSession.js';
import ClassEventLog from '../models/ClassEventLog.js';
import TeacherClassReview from '../models/TeacherClassReview.js';
import PlatformSettings from '../models/PlatformSettings.js';

/**
 * Builds UTC Date objects for scheduledStart and scheduledEnd from date + HH:mm strings.
 * Defaults to IST (+330 min) unless CLASS_TIMEZONE_OFFSET_MINUTES is explicitly set.
 */
export const computeScheduledWindow = (dateInput, startTime = '09:00', endTime = '10:00', explicitDuration = null) => {
  const tzOffsetMin = Number(process.env.CLASS_TIMEZONE_OFFSET_MINUTES ?? 330);
  const d = new Date(dateInput);
  const yyyy = d.getUTCFullYear();
  const mm = d.getUTCMonth();
  const dd = d.getUTCDate();

  const [sH = 0, sM = 0] = String(startTime).split(':').map(Number);
  const [eH = 0, eM = 0] = String(endTime).split(':').map(Number);

  const startUtcMs = Date.UTC(yyyy, mm, dd, sH, sM, 0, 0) - tzOffsetMin * 60000;
  let endUtcMs = Date.UTC(yyyy, mm, dd, eH, eM, 0, 0) - tzOffsetMin * 60000;
  if (endUtcMs <= startUtcMs) {
    endUtcMs += 24 * 60 * 60 * 1000;
  }

  const diffMin = Math.max(1, Math.round((endUtcMs - startUtcMs) / 60000));
  const scheduledDuration = Number(explicitDuration) > 0 ? Number(explicitDuration) : diffMin;
  if (Number(explicitDuration) > 0) {
    endUtcMs = startUtcMs + scheduledDuration * 60000;
  }

  return {
    scheduledStart: new Date(startUtcMs),
    scheduledEnd: new Date(endUtcMs),
    scheduledDuration,
  };
};

/**
 * Merges overlapping [startMs, endMs] intervals so overlapping connections are never double-counted.
 */
export const mergeIntervals = (intervals = []) => {
  const valid = intervals
    .filter((iv) => Number.isFinite(iv.start) && Number.isFinite(iv.end) && iv.end > iv.start)
    .sort((a, b) => a.start - b.start);

  if (valid.length === 0) return [];

  const merged = [{ ...valid[0] }];
  for (let i = 1; i < valid.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = valid[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
};

/**
 * Calculates teacher connection duration metrics strictly from server-verified sessions
 * clamped inside the scheduled class window.
 */
export const calculateTeacherDurationMetrics = ({
  scheduledStart,
  scheduledEnd,
  scheduledDuration,
  actualEnd,
  teacherSessions = [],
  gracePeriodMinutes = 2,
  now = new Date(),
}) => {
  const windowStart = new Date(scheduledStart).getTime();
  const windowEnd = new Date(scheduledEnd).getTime();
  const fallbackEnd = actualEnd ? Math.min(new Date(actualEnd).getTime(), windowEnd) : Math.min(now.getTime(), windowEnd);

  const clampedIntervals = [];
  let teacherFirstJoin = null;
  let teacherLastLeave = null;
  let explicitTechDisconnect = false;

  for (const s of teacherSessions) {
    const jMs = new Date(s.joinTime).getTime();
    const lMs = s.leaveTime ? new Date(s.leaveTime).getTime() : fallbackEnd;

    if (!teacherFirstJoin || jMs < teacherFirstJoin.getTime()) {
      teacherFirstJoin = new Date(jMs);
    }
    if (s.leaveTime && (!teacherLastLeave || lMs > teacherLastLeave.getTime())) {
      teacherLastLeave = new Date(lMs);
    }
    if (s.isTechnicalDisconnect) {
      explicitTechDisconnect = true;
    }

    const start = Math.max(jMs, windowStart);
    const end = Math.min(lMs, windowEnd);
    if (end > start) {
      clampedIntervals.push({ start, end });
    }
  }

  const merged = mergeIntervals(clampedIntervals);
  const rawMs = merged.reduce((sum, iv) => sum + (iv.end - iv.start), 0);
  const rawTeacherDuration = Math.round((rawMs / 60000) * 10) / 10;

  // Check technical disconnection gaps within merged intervals
  const graceMs = Math.max(0, Number(gracePeriodMinutes) || 0) * 60000;
  let graceCreditMs = 0;
  for (let i = 1; i < merged.length; i += 1) {
    const gap = merged[i].start - merged[i - 1].end;
    if (gap > 0 && gap <= graceMs) {
      graceCreditMs += gap;
    }
  }

  const graceCreditMinutes = Math.round((graceCreditMs / 60000) * 10) / 10;
  const durationTotal = Number(scheduledDuration) || Math.max(1, Math.round((windowEnd - windowStart) / 60000));
  const actualTeacherDuration = Math.min(
    durationTotal,
    Math.round((rawTeacherDuration + graceCreditMinutes) * 10) / 10
  );
  const durationShortfall = Math.max(0, Math.round((durationTotal - actualTeacherDuration) * 10) / 10);
  const completionPercentage =
    durationTotal > 0 ? Math.min(100, Math.round((actualTeacherDuration / durationTotal) * 1000) / 10) : 100;

  const reconnectionCount = Math.max(0, teacherSessions.length - 1);
  const hadTechnicalDisconnection = reconnectionCount > 0 || explicitTechDisconnect;

  return {
    teacherFirstJoin,
    teacherLastLeave,
    rawTeacherDuration,
    graceCreditMinutes,
    actualTeacherDuration,
    durationShortfall,
    completionPercentage,
    hadTechnicalDisconnection,
    reconnectionCount,
    mergedIntervals: merged.map((m) => ({
      start: new Date(m.start),
      end: new Date(m.end),
      minutes: Math.round(((m.end - m.start) / 60000) * 10) / 10,
    })),
  };
};

/**
 * Recalculates class duration metrics from verified DB records and updates TeacherClassReview.
 * IMPORTANT: Never imposes automatic fines or payment deductions.
 */
export const recalculateClassSessionMetrics = async (classSessionId, { finalize = false, livekitConfigured = true } = {}) => {
  const session = await ClassSession.findById(classSessionId);
  if (!session) return null;

  const [settings, teacherSessions, verifiedLogsCount] = await Promise.all([
    PlatformSettings.findOne().select('technicalGracePeriodMinutes'),
    ClassParticipantSession.find({ classSessionId: session._id, role: 'teacher' }).sort({ joinTime: 1 }),
    ClassEventLog.countDocuments({ classSessionId: session._id, eventSource: 'livekit_webhook', verified: true }),
  ]);

  const gracePeriodMinutes =
    settings?.technicalGracePeriodMinutes ?? Number(process.env.LIVEKIT_GRACE_PERIOD_MINUTES ?? 2);

  // Backfill scheduledStart/scheduledEnd if missing on older ClassSession records
  if (!session.scheduledStart || !session.scheduledEnd) {
    const win = computeScheduledWindow(session.date, session.startTime, session.endTime, session.scheduledDuration);
    session.scheduledStart = win.scheduledStart;
    session.scheduledEnd = win.scheduledEnd;
    session.scheduledDuration = win.scheduledDuration;
  }

  const metrics = calculateTeacherDurationMetrics({
    scheduledStart: session.scheduledStart,
    scheduledEnd: session.scheduledEnd,
    scheduledDuration: session.scheduledDuration,
    actualEnd: session.actualEnd,
    teacherSessions,
    gracePeriodMinutes,
  });

  if (metrics.teacherFirstJoin) session.teacherFirstJoin = metrics.teacherFirstJoin;
  if (metrics.teacherLastLeave) session.teacherLastLeave = metrics.teacherLastLeave;
  session.rawTeacherDuration = metrics.rawTeacherDuration;
  session.graceCreditMinutes = metrics.graceCreditMinutes;
  session.actualTeacherDuration = metrics.actualTeacherDuration;
  session.durationShortfall = metrics.durationShortfall;
  session.completionPercentage = metrics.completionPercentage;
  session.hadTechnicalDisconnection = metrics.hadTechnicalDisconnection;
  session.reconnectionCount = metrics.reconnectionCount;

  const hasOpenTeacherSession = teacherSessions.some((s) => !s.leaveTime);
  const isCompletedOrEnding = finalize || session.status === 'completed';

  if (!livekitConfigured && teacherSessions.length === 0) {
    session.trackingStatus = 'not_configured';
  } else if (isCompletedOrEnding) {
    const incomplete =
      verifiedLogsCount === 0 ||
      teacherSessions.length === 0 ||
      hasOpenTeacherSession;
    session.trackingStatus = incomplete ? 'incomplete_data' : 'completed';
  } else if (session.status === 'live' || teacherSessions.length > 0) {
    session.trackingStatus = 'in_progress';
  }

  await session.save();

  // Create or update TeacherClassReview when class is finalized/completed or has webhook data
  if (isCompletedOrEnding) {
    let review = await TeacherClassReview.findOne({ classSessionId: session._id });
    const needsAdminReview =
      session.trackingStatus === 'incomplete_data' ||
      session.durationShortfall > 0;

    if (!review) {
      review = await TeacherClassReview.create({
        classSessionId: session._id,
        teacherId: session.teacher,
        technicalIssue: metrics.hadTechnicalDisconnection,
        reviewStatus:
          session.trackingStatus === 'incomplete_data'
            ? 'incomplete_data'
            : session.durationShortfall > 0
            ? 'pending_review'
            : 'not_required',
      });
    } else if (review.reviewStatus !== 'reviewed') {
      review.technicalIssue = review.technicalIssue || metrics.hadTechnicalDisconnection;
      if (review.reviewStatus !== 'explanation_submitted') {
        review.reviewStatus =
          session.trackingStatus === 'incomplete_data'
            ? 'incomplete_data'
            : session.durationShortfall > 0
            ? 'pending_review'
            : 'not_required';
      }
      await review.save();
    }

    return { session, metrics, review, needsAdminReview };
  }

  return { session, metrics, review: null, needsAdminReview: false };
};
