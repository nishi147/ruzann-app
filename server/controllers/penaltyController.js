import TeacherPenalty from '../models/TeacherPenalty.js';
import TeacherClassReview from '../models/TeacherClassReview.js';
import ClassSession from '../models/ClassSession.js';
import User from '../models/User.js';
import { notifyTeacherAndAdmins } from '../utils/monitoringNotifications.js';
import { logActivity } from '../utils/helpers.js';

/**
 * GET /api/penalties
 * Admin gets all penalties (+ teacher/class options); Teacher gets ONLY own penalties; Student forbidden.
 */
export const getPenalties = async (req, res) => {
  try {
    const { teacherId, status } = req.query;
    const filter = {};

    if (req.user.role === 'teacher') {
      filter.teacherId = req.user._id;
    } else if (teacherId) {
      filter.teacherId = teacherId;
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    const penalties = await TeacherPenalty.find(filter)
      .populate('teacherId', 'name email phone')
      .populate({
        path: 'classSessionId',
        select: 'title subject date startTime endTime scheduledDuration actualTeacherDuration durationShortfall batch',
        populate: { path: 'batch', select: 'name code' },
      })
      .populate('reviewId', 'adminDecision adminRemarks teacherExplanation')
      .populate('approvedBy', 'name email')
      .populate('reversedBy', 'name email')
      .populate('auditTrail.actor', 'name role')
      .sort({ createdAt: -1 });

    if (req.user.role === 'admin') {
      const [teachers, classes] = await Promise.all([
        User.find({ role: 'teacher' }).select('name email'),
        ClassSession.find().select('title date teacher durationShortfall').populate('teacher', 'name').sort({ date: -1 }).limit(100),
      ]);
      return res.json({ penalties, teachers, classes });
    }

    res.json({ penalties });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /api/penalties
 * Super Admin ONLY: Manually impose a penalty after reviewing class session.
 */
export const createPenalty = async (req, res) => {
  try {
    const { teacherId, classSessionId, fineAmount, reason, adminRemarks = '', status = 'approved' } = req.body;

    if (!teacherId || !classSessionId || !reason?.trim()) {
      return res.status(400).json({ message: 'Teacher, class session, and reason are required.' });
    }
    const amount = Number(fineAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({ message: 'Fine amount must be a valid non-negative number.' });
    }

    const session = await ClassSession.findById(classSessionId);
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    const review = await TeacherClassReview.findOne({ classSessionId });
    const now = new Date();

    const penalty = await TeacherPenalty.create({
      teacherId,
      classSessionId,
      reviewId: review?._id,
      shortfallMinutes: session.durationShortfall || 0,
      fineAmount: amount,
      reason: reason.trim(),
      status: ['pending', 'approved', 'waived', 'settled'].includes(status) ? status : 'approved',
      approvedBy: req.user._id,
      approvedAt: now,
      adminRemarks,
      auditTrail: [
        {
          action: 'CREATED_BY_ADMIN',
          status,
          fineAmount: amount,
          remarks: reason.trim(),
          actor: req.user._id,
          timestamp: now,
        },
      ],
    });

    await notifyTeacherAndAdmins({
      io: req.app.get('io'),
      teacherId,
      title: `Penalty Record Created: ${session.title}`,
      message: `Super Admin recorded a penalty (${status}) of ₹${amount.toLocaleString()}. Reason: ${reason.trim()}`,
      type: 'penalty',
      teacherLink: '/teacher/class-performance',
      createdBy: req.user._id,
    });

    await logActivity({
      user: req.user._id,
      action: 'CREATE_TEACHER_PENALTY',
      entityType: 'TeacherPenalty',
      entityId: penalty._id,
      details: `Created penalty ₹${amount} for class "${session.title}"`,
      req,
    });

    res.status(201).json({ penalty });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * PUT /api/penalties/:id
 * Super Admin ONLY: Modify penalty amount, status (pending/approved/waived/settled), or remarks.
 */
export const updatePenalty = async (req, res) => {
  try {
    const { fineAmount, reason, status, adminRemarks } = req.body;
    const penalty = await TeacherPenalty.findById(req.params.id).populate('classSessionId', 'title');
    if (!penalty) return res.status(404).json({ message: 'Penalty record not found.' });

    if (fineAmount !== undefined) {
      const amount = Number(fineAmount);
      if (!Number.isFinite(amount) || amount < 0) {
        return res.status(400).json({ message: 'Fine amount must be non-negative.' });
      }
      penalty.fineAmount = amount;
    }
    if (reason !== undefined) penalty.reason = reason.trim();
    if (adminRemarks !== undefined) penalty.adminRemarks = adminRemarks;
    if (status && ['pending', 'approved', 'waived', 'settled'].includes(status)) {
      penalty.status = status;
    }

    penalty.auditTrail.push({
      action: status === 'waived' ? 'WAIVED_BY_ADMIN' : 'UPDATED_BY_ADMIN',
      status: penalty.status,
      fineAmount: penalty.fineAmount,
      remarks: adminRemarks || reason || 'Updated by Super Admin',
      actor: req.user._id,
      timestamp: new Date(),
    });

    await penalty.save();

    if (status === 'waived') {
      await notifyTeacherAndAdmins({
        io: req.app.get('io'),
        teacherId: penalty.teacherId,
        title: `Penalty Waived: ${penalty.classSessionId?.title || 'Class Session'}`,
        message: `Super Admin has waived your penalty. ${adminRemarks || ''}`.trim(),
        type: 'penalty',
        teacherLink: '/teacher/class-performance',
        createdBy: req.user._id,
      });
    }

    await logActivity({
      user: req.user._id,
      action: 'UPDATE_TEACHER_PENALTY',
      entityType: 'TeacherPenalty',
      entityId: penalty._id,
      details: `Updated penalty to ${penalty.status} (₹${penalty.fineAmount})`,
      req,
    });

    res.json({ penalty });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /api/penalties/:id/reverse
 * Super Admin ONLY: Reverses an existing penalty with full audit trail.
 */
export const reversePenalty = async (req, res) => {
  try {
    const { reversalReason = 'Reversed by Super Admin', adminRemarks = '' } = req.body;
    const penalty = await TeacherPenalty.findById(req.params.id).populate('classSessionId', 'title');
    if (!penalty) return res.status(404).json({ message: 'Penalty record not found.' });

    const now = new Date();
    penalty.status = 'reversed';
    penalty.reversedBy = req.user._id;
    penalty.reversedAt = now;
    penalty.reversalReason = reversalReason;
    if (adminRemarks) penalty.adminRemarks = adminRemarks;

    penalty.auditTrail.push({
      action: 'REVERSED_BY_ADMIN',
      status: 'reversed',
      fineAmount: penalty.fineAmount,
      remarks: reversalReason,
      actor: req.user._id,
      timestamp: now,
    });
    await penalty.save();

    if (penalty.reviewId) {
      await TeacherClassReview.findByIdAndUpdate(penalty.reviewId, {
        $set: {
          adminDecision: 'no_penalty',
          adminRemarks: `Penalty reversed: ${reversalReason}`,
          reviewedBy: req.user._id,
          reviewedAt: now,
        },
        $push: {
          decisionHistory: {
            decision: 'no_penalty',
            remarks: `Penalty reversed: ${reversalReason}`,
            fineAmount: 0,
            decidedBy: req.user._id,
            decidedAt: now,
            action: 'penalty_reversed',
          },
        },
      });
    }

    await notifyTeacherAndAdmins({
      io: req.app.get('io'),
      teacherId: penalty.teacherId,
      title: `Penalty Reversed: ${penalty.classSessionId?.title || 'Class Session'}`,
      message: `Your penalty of ₹${(penalty.fineAmount || 0).toLocaleString()} was reversed by Super Admin. Reason: ${reversalReason}`,
      type: 'penalty',
      teacherLink: '/teacher/class-performance',
      createdBy: req.user._id,
    });

    await logActivity({
      user: req.user._id,
      action: 'REVERSE_TEACHER_PENALTY',
      entityType: 'TeacherPenalty',
      entityId: penalty._id,
      details: `Reversed penalty ₹${penalty.fineAmount} (${reversalReason})`,
      req,
    });

    res.json({ penalty });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
