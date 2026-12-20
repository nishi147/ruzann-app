import ClassSession from '../models/ClassSession.js';
import ClassParticipantSession from '../models/ClassParticipantSession.js';
import ClassEventLog from '../models/ClassEventLog.js';
import TeacherClassReview from '../models/TeacherClassReview.js';
import TeacherPenalty from '../models/TeacherPenalty.js';
import TeacherProfile from '../models/TeacherProfile.js';
import User from '../models/User.js';
import Batch from '../models/Batch.js';
import Course from '../models/Course.js';
import PlatformSettings from '../models/PlatformSettings.js';
import { calculateTeacherDurationMetrics } from '../utils/durationCalculator.js';
import { notifyTeacherAndAdmins } from '../utils/monitoringNotifications.js';
import { logActivity } from '../utils/helpers.js';
import { isLiveKitConfigured } from '../utils/livekit.js';

const DECISION_LABELS = {
  none: 'Pending Review',
  no_penalty: 'No Penalty – Class Accepted',
  excused: 'Excused – Valid Reason Accepted',
  warning: 'Warning – No Financial Penalty',
  fine_imposed: 'Fine Imposed',
  makeup_required: 'Makeup Class Required',
  further_review: 'Further Review Required',
};

/**
 * GET /api/class-monitoring/teacher
 * Returns the logged-in teacher's class performance analytics and history.
 */
export const getTeacherMonitoring = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const [classes, reviews, penalties] = await Promise.all([
      ClassSession.find({ teacher: teacherId })
        .populate('course', 'title code')
        .populate('batch', 'name code')
        .sort({ date: -1, startTime: -1 }),
      TeacherClassReview.find({ teacherId })
        .populate('reviewedBy', 'name')
        .lean(),
      TeacherPenalty.find({ teacherId })
        .populate('classSessionId', 'title date startTime endTime')
        .populate('approvedBy', 'name')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const reviewMap = new Map(reviews.map((r) => [String(r.classSessionId), r]));
    const penaltyMap = new Map(penalties.map((p) => [String(p.classSessionId?._id || p.classSessionId), p]));

    const completedClasses = classes.filter((c) => c.status === 'completed');
    const cancelledEarly = classes.filter((c) => c.status === 'cancelled' && c.cancellationType === 'early').length;
    const cancelledLate = classes.filter((c) => c.status === 'cancelled' && c.cancellationType === 'late').length;
    const completionRates = completedClasses.map((c) => c.completionPercentage || 0);
    const averageCompletion =
      completionRates.length > 0
        ? Math.round((completionRates.reduce((a, b) => a + b, 0) / completionRates.length) * 10) / 10
        : 100;

    const completedOnTime = completedClasses.filter((c) => (c.durationShortfall || 0) === 0).length;
    const classesWithShortfall = completedClasses.filter((c) => (c.durationShortfall || 0) > 0).length;
    const awaitingAdminReview = reviews.filter((r) =>
      ['pending_review', 'explanation_submitted', 'incomplete_data'].includes(r.reviewStatus)
    ).length;

    const approvedPenalties = penalties.filter((p) => ['approved', 'settled'].includes(p.status));

    const records = classes.map((c) => {
      const rev = reviewMap.get(String(c._id)) || null;
      const pen = penaltyMap.get(String(c._id)) || null;
      return {
        ...c.toObject(),
        review: rev,
        penalty: pen,
        decisionLabel: DECISION_LABELS[rev?.adminDecision || 'none'] || 'Pending Review',
      };
    });

    res.json({
      livekitConfigured: isLiveKitConfigured(),
      summary: {
        totalScheduled: classes.length,
        totalCompleted: completedClasses.length,
        cancelledEarly,
        cancelledLate,
        averageCompletion,
        completedOnTime,
        classesWithShortfall,
        awaitingAdminReview,
        approvedPenaltiesCount: approvedPenalties.length,
        approvedPenaltiesAmount: approvedPenalties.reduce((s, p) => s + (p.fineAmount || 0), 0),
      },
      records,
      penalties,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /api/class-monitoring/admin
 * Super Admin institutional class duration monitoring dashboard & filters.
 */
export const getAdminMonitoring = async (req, res) => {
  try {
    const { teacherId, batchId, courseId, status, reviewStatus, from, to } = req.query;

    const filter = {};
    if (teacherId) filter.teacher = teacherId;
    if (batchId) filter.batch = batchId;
    if (courseId) filter.course = courseId;
    if (status && status !== 'all') filter.status = status;
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(from);
      if (to) {
        const endD = new Date(to);
        endD.setHours(23, 59, 59, 999);
        filter.date.$lte = endD;
      }
    }

    const [allClasses, reviews, penalties, teachers, batches, courses] = await Promise.all([
      ClassSession.find(filter)
        .populate('teacher', 'name email avatar')
        .populate('batch', 'name code')
        .populate('course', 'title code')
        .sort({ date: -1, startTime: -1 }),
      TeacherClassReview.find().populate('reviewedBy', 'name').lean(),
      TeacherPenalty.find().lean(),
      User.find({ role: 'teacher' }).select('name email'),
      Batch.find().select('name code'),
      Course.find().select('title code'),
    ]);

    const reviewMap = new Map(reviews.map((r) => [String(r.classSessionId), r]));
    const penaltyMap = new Map(penalties.map((p) => [String(p.classSessionId), p]));

    let records = allClasses.map((c) => {
      const rev = reviewMap.get(String(c._id)) || null;
      const pen = penaltyMap.get(String(c._id)) || null;
      const derivedReviewStatus =
        rev?.reviewStatus ||
        (c.status === 'cancelled'
          ? c.cancellationReviewStatus || (c.cancellationType === 'late' ? 'pending_review' : 'not_required')
          : c.trackingStatus === 'incomplete_data'
          ? 'incomplete_data'
          : (c.durationShortfall || 0) > 0
          ? 'pending_review'
          : 'not_required');
      return {
        ...c.toObject(),
        review: rev,
        penalty: pen,
        derivedReviewStatus,
        decisionLabel: DECISION_LABELS[rev?.adminDecision || 'none'] || 'Pending Review',
      };
    });

    if (reviewStatus && reviewStatus !== 'all') {
      records = records.filter((r) => r.derivedReviewStatus === reviewStatus);
    }

    const completed = allClasses.filter((c) => c.status === 'completed');
    const cancelledClasses = allClasses.filter((c) => c.status === 'cancelled').length;
    const lateCancellations = allClasses.filter((c) => c.status === 'cancelled' && c.cancellationType === 'late').length;
    const shortDurationClasses = completed.filter((c) => (c.durationShortfall || 0) > 0).length;
    const pendingTeacherSet = new Set();
    records.forEach((r) => {
      if (['pending_review', 'explanation_submitted', 'incomplete_data'].includes(r.derivedReviewStatus)) {
        if (r.teacher?._id) pendingTeacherSet.add(String(r.teacher._id));
      }
    });

    const avgCompletion =
      completed.length > 0
        ? Math.round((completed.reduce((s, c) => s + (c.completionPercentage || 0), 0) / completed.length) * 10) / 10
        : 100;

    const totalPenaltiesApproved = penalties.filter((p) => ['approved', 'settled'].includes(p.status)).length;
    const totalCasesExcused = reviews.filter((r) => ['excused', 'no_penalty'].includes(r.adminDecision)).length;

    res.json({
      livekitConfigured: isLiveKitConfigured(),
      analytics: {
        totalScheduled: allClasses.length,
        totalCompleted: completed.length,
        cancelledClasses,
        lateCancellations,
        shortDurationClasses,
        teachersWithPendingReviews: pendingTeacherSet.size,
        averageCompletion: avgCompletion,
        totalPenaltiesApproved,
        totalCasesExcused,
      },
      records,
      filters: { teachers, batches, courses },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /api/class-monitoring/:classId
 * Detailed duration, participant session intervals, explanation, and review report.
 */
export const getClassMonitoringDetail = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.classId)
      .populate('teacher', 'name email phone avatar')
      .populate('batch', 'name code students')
      .populate('course', 'title code');

    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (req.user.role === 'teacher' && String(session.teacher?._id || session.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only view your own class monitoring reports.' });
    }

    const [teacherProfile, participantSessions, review, penalty, eventLogs, settings] = await Promise.all([
      TeacherProfile.findOne({ user: session.teacher?._id || session.teacher }).select('employeeId specialization'),
      ClassParticipantSession.find({ classSessionId: session._id })
        .populate('userId', 'name email role')
        .sort({ joinTime: 1 }),
      TeacherClassReview.findOne({ classSessionId: session._id })
        .populate('reviewedBy', 'name email')
        .populate('decisionHistory.decidedBy', 'name'),
      TeacherPenalty.findOne({ classSessionId: session._id })
        .populate('approvedBy', 'name')
        .populate('reversedBy', 'name'),
      ClassEventLog.find({ classSessionId: session._id }).sort({ eventTimestamp: 1 }),
      PlatformSettings.findOne().select('technicalGracePeriodMinutes'),
    ]);

    const teacherSessions = participantSessions.filter((p) => p.role === 'teacher');
    const gracePeriodMinutes =
      settings?.technicalGracePeriodMinutes ?? Number(process.env.LIVEKIT_GRACE_PERIOD_MINUTES ?? 2);

    const metrics =
      session.scheduledStart && session.scheduledEnd
        ? calculateTeacherDurationMetrics({
            scheduledStart: session.scheduledStart,
            scheduledEnd: session.scheduledEnd,
            scheduledDuration: session.scheduledDuration,
            actualEnd: session.actualEnd,
            teacherSessions,
            gracePeriodMinutes,
          })
        : null;

    const systemRecommendation =
      session.status === 'cancelled'
        ? session.cancellationType === 'late'
          ? `Late teacher cancellation (${session.cancellationNoticeMinutes ?? 0} mins notice). Flagged for Super Admin review — no automatic fine.`
          : session.cancellationType === 'early'
          ? `Early teacher cancellation (${session.cancellationNoticeMinutes ?? 0} mins notice). Meets notice policy; no automatic penalty.`
          : 'Class cancelled by Super Admin.'
        : session.trackingStatus === 'not_configured'
        ? 'LiveKit video classroom integration is not configured. No verified session events recorded.'
        : session.trackingStatus === 'incomplete_data'
        ? 'Tracking data is incomplete (missing server-side LiveKit webhook events). Super Admin manual review advised.'
        : (session.durationShortfall || 0) > 0
        ? `Class duration was ${session.durationShortfall} minute(s) shorter than scheduled (${session.actualTeacherDuration}/${session.scheduledDuration} mins). Verified connection time measures presence only — Super Admin decides whether any action is warranted.`
        : 'Teacher fulfilled full scheduled duration within the class window.';

    res.json({
      classSession: session,
      teacherEmployeeId: teacherProfile?.employeeId || '',
      teacherSessions,
      participantSessions,
      mergedIntervals: metrics?.mergedIntervals || [],
      gracePeriodMinutes,
      review,
      penalty,
      eventLogs,
      systemRecommendation,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /api/class-monitoring/:classId/events
 * Returns raw immutable audit event history for a class.
 */
export const getClassMonitoringEvents = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.classId).select('teacher');
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (req.user.role === 'teacher' && String(session.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized to view events for this class.' });
    }

    const events = await ClassEventLog.find({ classSessionId: req.params.classId }).sort({ eventTimestamp: 1 });
    res.json({ events });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /api/class-monitoring/:classId/explanation
 * Allows the assigned teacher to submit an explanation for a duration shortfall or technical issue.
 * Teachers cannot modify recorded duration or penalty records.
 */
export const submitTeacherExplanation = async (req, res) => {
  try {
    const { teacherExplanation, explanationCategory, supportingDetails, technicalIssue } = req.body;
    if (!teacherExplanation || !teacherExplanation.trim()) {
      return res.status(400).json({ message: 'Please provide an explanation for this class.' });
    }

    const session = await ClassSession.findById(req.params.classId);
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (String(session.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only submit explanations for your own classes.' });
    }

    let review = await TeacherClassReview.findOne({ classSessionId: session._id });
    if (!review) {
      review = new TeacherClassReview({
        classSessionId: session._id,
        teacherId: req.user._id,
      });
    }

    review.teacherExplanation = teacherExplanation.trim();
    review.explanationCategory = explanationCategory || 'other';
    review.supportingDetails = supportingDetails || '';
    review.technicalIssue = Boolean(technicalIssue);
    review.explanationSubmittedAt = new Date();
    if (review.reviewStatus !== 'reviewed') {
      review.reviewStatus = 'explanation_submitted';
    }
    await review.save();

    if (session.status === 'cancelled') {
      session.cancellationReviewStatus = decision === 'further_review' ? 'pending_review' : 'reviewed';
      await session.save();
    }

    await notifyTeacherAndAdmins({
      io: req.app.get('io'),
      adminNotify: true,
      title: `Teacher Explanation Submitted: ${session.title}`,
      message: `${req.user.name} submitted a duration explanation (${explanationCategory || 'other'}). Review required.`,
      type: 'monitoring',
      adminLink: '/admin/monitoring',
      createdBy: req.user._id,
    });

    await logActivity({
      user: req.user._id,
      action: 'SUBMIT_CLASS_EXPLANATION',
      entityType: 'TeacherClassReview',
      entityId: review._id,
      details: `Submitted explanation for "${session.title}"`,
      req,
    });

    res.json({ review });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /api/class-monitoring/:classId/review
 * Super Admin ONLY: Review class duration report and decide outcome manually.
 * STRICT RULE: Never automatically calculate or impose fines.
 */
export const submitAdminReview = async (req, res) => {
  try {
    const { decision, adminRemarks = '', fineAmount, reason = '' } = req.body;
    const validDecisions = ['no_penalty', 'excused', 'warning', 'fine_imposed', 'makeup_required', 'further_review'];
    if (!validDecisions.includes(decision)) {
      return res.status(400).json({ message: 'Invalid review decision selected.' });
    }

    const session = await ClassSession.findById(req.params.classId);
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (decision === 'fine_imposed') {
      const manualFine = Number(fineAmount);
      if (!Number.isFinite(manualFine) || manualFine <= 0) {
        return res.status(400).json({ message: 'Super Admin must manually enter a valid fine amount greater than 0.' });
      }
      if (!reason.trim()) {
        return res.status(400).json({ message: 'A reason for the penalty is required.' });
      }
    }

    let review = await TeacherClassReview.findOne({ classSessionId: session._id });
    if (!review) {
      review = new TeacherClassReview({
        classSessionId: session._id,
        teacherId: session.teacher,
      });
    }

    const now = new Date();
    review.adminDecision = decision;
    review.adminRemarks = adminRemarks;
    review.reviewedBy = req.user._id;
    review.reviewedAt = now;
    review.reviewStatus = decision === 'further_review' ? 'pending_review' : 'reviewed';
    review.decisionHistory.push({
      decision,
      remarks: adminRemarks,
      fineAmount: decision === 'fine_imposed' ? Number(fineAmount) : 0,
      decidedBy: req.user._id,
      decidedAt: now,
      action: 'admin_review',
    });
    await review.save();

    if (session.status === 'cancelled') {
      session.cancellationReviewStatus = decision === 'further_review' ? 'pending_review' : 'reviewed';
      await session.save();
    }

    let penalty = null;
    if (decision === 'fine_imposed') {
      const amount = Number(fineAmount);
      penalty = await TeacherPenalty.create({
        teacherId: session.teacher,
        classSessionId: session._id,
        reviewId: review._id,
        shortfallMinutes: session.durationShortfall || 0,
        fineAmount: amount,
        reason: reason.trim(),
        status: 'approved',
        approvedBy: req.user._id,
        approvedAt: now,
        adminRemarks,
        auditTrail: [
          {
            action: 'IMPOSED_BY_ADMIN',
            status: 'approved',
            fineAmount: amount,
            remarks: reason.trim(),
            actor: req.user._id,
            timestamp: now,
          },
        ],
      });
    }

    const label = DECISION_LABELS[decision] || decision;
    await notifyTeacherAndAdmins({
      io: req.app.get('io'),
      teacherId: session.teacher,
      title: `Class Review Decision: ${session.title}`,
      message:
        decision === 'fine_imposed'
          ? `Super Admin decision: ${label} (₹${Number(fineAmount).toLocaleString()}). Reason: ${reason}`
          : `Super Admin decision: ${label}. ${adminRemarks || ''}`.trim(),
      type: decision === 'fine_imposed' ? 'penalty' : 'monitoring',
      teacherLink: '/teacher/class-performance',
      createdBy: req.user._id,
    });

    await logActivity({
      user: req.user._id,
      action: 'ADMIN_CLASS_REVIEW',
      entityType: 'TeacherClassReview',
      entityId: review._id,
      details: `Decision "${decision}" on "${session.title}"${decision === 'fine_imposed' ? ` (Fine ₹${fineAmount})` : ''}`,
      req,
    });

    res.json({ review, penalty });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
