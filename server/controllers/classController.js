import ClassSession from '../models/ClassSession.js';
import Course from '../models/Course.js';
import Batch from '../models/Batch.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import ClassEventLog from '../models/ClassEventLog.js';
import ClassParticipantSession from '../models/ClassParticipantSession.js';
import TeacherClassReview from '../models/TeacherClassReview.js';
import PlatformSettings from '../models/PlatformSettings.js';
import Assignment from '../models/Assignment.js';
import Attendance from '../models/Attendance.js';
import TeacherPenalty from '../models/TeacherPenalty.js';
import { emitNotification, logActivity } from '../utils/helpers.js';
import {
  isLiveKitConfigured,
  getLiveKitConfig,
  createClassroomToken,
  ensureLiveKitRoom,
  closeLiveKitRoom,
} from '../utils/livekit.js';
import { computeScheduledWindow, recalculateClassSessionMetrics } from '../utils/durationCalculator.js';
import { notifyTeacherAndAdmins } from '../utils/monitoringNotifications.js';
import { dispatchAutomatedWhatsApp } from '../utils/zomoWhatsapp.js';

const getPublicPortalUrl = (path = '') => {
  const base = (process.env.CLIENT_URL || 'https://ruzann-portal.vercel.app').replace(/\/+$/, '');
  return `${base}${path}`;
};

const getSessionTargetStudents = (session, batchDoc = null) => {
  if (session.classType === 'one_to_one' && session.assignedStudent) {
    return [String(session.assignedStudent._id || session.assignedStudent)];
  }
  return (batchDoc?.students || session.batch?.students || []).map((s) => String(s._id || s));
};

const applyCancellationPolicy = async ({ session, reason, actorUser, io, req }) => {
  const settings = await PlatformSettings.findOne().select('cancellationNoticeHours');
  const thresholdHours = settings?.cancellationNoticeHours ?? 4;
  const thresholdMinutes = thresholdHours * 60;

  const schedStart =
    session.scheduledStart ||
    computeScheduledWindow(session.date, session.startTime, session.endTime, session.scheduledDuration).scheduledStart;

  const now = new Date();
  const noticeMinutes = Math.round((new Date(schedStart).getTime() - now.getTime()) / 60000);

  session.status = 'cancelled';
  session.cancelledAt = now;
  session.cancelledBy = actorUser._id;
  session.cancelledByRole = actorUser.role === 'teacher' ? 'teacher' : 'admin';
  session.cancellationReason = (reason || 'Cancelled').trim();
  session.cancellationNoticeMinutes = noticeMinutes;

  if (actorUser.role === 'teacher') {
    const isEarly = noticeMinutes >= thresholdMinutes;
    session.cancellationType = isEarly ? 'early' : 'late';
    session.cancellationReviewStatus = isEarly ? 'not_required' : 'pending_review';
  } else {
    session.cancellationType = 'admin_cancelled';
    session.cancellationReviewStatus = 'not_required';
  }

  await session.save();

  // Record review entry for teacher cancellations (never auto-imposes any fine)
  if (actorUser.role === 'teacher') {
    const isEarly = session.cancellationType === 'early';
    await TeacherClassReview.findOneAndUpdate(
      { classSessionId: session._id },
      {
        classSessionId: session._id,
        teacherId: session.teacher?._id || session.teacher,
        reviewType: 'cancellation',
        teacherExplanation: session.cancellationReason,
        explanationSubmittedAt: now,
        reviewStatus: isEarly ? 'not_required' : 'pending_review',
        adminDecision: isEarly ? 'no_penalty' : 'none',
        adminRemarks: isEarly
          ? `Early cancellation (${Math.floor(noticeMinutes / 60)}h ${Math.max(0, noticeMinutes % 60)}m notice >= ${thresholdHours}h policy). No automatic penalty.`
          : '',
      },
      { new: true, upsert: true }
    );
  }

  await ClassEventLog.create({
    classSessionId: session._id,
    eventType: 'class_cancelled',
    participantId: String(actorUser._id),
    eventTimestamp: now,
    eventSource: 'server_api',
    verified: true,
    metadata: {
      cancelledByRole: actorUser.role,
      cancellationType: session.cancellationType,
      noticeMinutes,
      thresholdHours,
      reason: session.cancellationReason,
    },
  });

  // Notify affected students + Super Admin + Teacher
  const batchDoc = await Batch.findById(session.batch?._id || session.batch).select('name students');
  const teacherUser = await User.findById(session.teacher?._id || session.teacher).select('name');
  const studentIds = getSessionTargetStudents(session, batchDoc);
  const dateStr = new Date(session.date).toLocaleDateString();

  if (studentIds.length > 0) {
    const stuNotif = await Notification.create({
      title: `Class Cancelled: ${session.title}`,
      message: `${session.subject} on ${dateStr} (${session.startTime}) has been cancelled. Reason: ${session.cancellationReason}`,
      type: 'class',
      targetType: 'user',
      targetUsers: studentIds,
      link: '/student/classes',
      createdBy: actorUser._id,
    });
    emitNotification(io, stuNotif);

    await dispatchAutomatedWhatsApp({
      userIds: studentIds,
      role: 'student',
      category: actorUser.role === 'teacher' ? 'class_cancelled_teacher' : 'class_cancelled_admin',
      preferenceKey: 'classes',
      text: `Class Cancelled: "${session.title}" scheduled on ${dateStr} at ${session.startTime} by ${teacherUser?.name || 'Instructor'} has been cancelled. Reason: ${session.cancellationReason}`,
      batch: batchDoc?._id,
      course: session.course?._id || session.course,
      idempotencyPrefix: `class-cancel-${session._id}-${now.getTime()}`,
      sentBy: actorUser._id,
      io,
    });
  }

  if (actorUser.role === 'teacher') {
    const isLate = session.cancellationType === 'late';
    const hrsLeft = (noticeMinutes / 60).toFixed(1);
    await notifyTeacherAndAdmins({
      io,
      teacherId: session.teacher?._id || session.teacher,
      adminNotify: true,
      title: isLate
        ? `Late Class Cancellation (${hrsLeft}h notice): ${session.title}`
        : `Early Class Cancellation (${hrsLeft}h notice): ${session.title}`,
      message: isLate
        ? `${teacherUser?.name || 'Teacher'} cancelled "${session.title}" with ${hrsLeft}h notice (< ${thresholdHours}h rule). Reason: ${session.cancellationReason}. Pending Super Admin review (no automatic fine).`
        : `${teacherUser?.name || 'Teacher'} cancelled "${session.title}" early (${hrsLeft}h notice >= ${thresholdHours}h rule). Reason: ${session.cancellationReason}.`,
      type: 'monitoring',
      teacherLink: '/teacher/class-performance',
      adminLink: '/admin/monitoring',
      createdBy: actorUser._id,
    });
  } else {
    await notifyTeacherAndAdmins({
      io,
      teacherId: session.teacher?._id || session.teacher,
      title: `Class Cancelled by Admin: ${session.title}`,
      message: `"${session.title}" on ${dateStr} at ${session.startTime} was cancelled by Super Admin. Reason: ${session.cancellationReason}`,
      type: 'class',
      teacherLink: '/teacher/classes',
      createdBy: actorUser._id,
    });
  }

  await logActivity({
    user: actorUser._id,
    action: 'CANCEL_CLASS',
    entityType: 'ClassSession',
    entityId: session._id,
    details: `Cancelled "${session.title}" (${session.cancellationType}, notice=${noticeMinutes}m)`,
    req,
  });

  return session;
};

const buildRoleScopedClassFilter = async (req, queryParams = {}) => {
  const { status, batchId, courseId, teacherId, studentId, classType, from, to, search = '', includeArchived } = queryParams;
  const filter = {};
  if (!(req.user.role === 'admin' && includeArchived === 'true')) {
    filter.isArchived = { $ne: true };
  }
  if (status && status !== 'all') filter.status = status;
  if (batchId) filter.batch = batchId;
  if (courseId) filter.course = courseId;
  if (classType && classType !== 'all') filter.classType = classType;

  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  const andClauses = [];

  if (req.user.role === 'teacher') {
    filter.teacher = req.user._id;
  } else if (req.user.role === 'admin' && teacherId) {
    filter.teacher = teacherId;
  } else if (req.user.role === 'student') {
    const batches = await Batch.find({ students: req.user._id }).select('_id');
    filter.batch = { $in: batches.map((b) => b._id) };
    andClauses.push({
      $or: [
        { classType: { $ne: 'one_to_one' } },
        { assignedStudent: req.user._id },
        { assignedStudent: { $exists: false } },
        { assignedStudent: null },
      ],
    });
  }

  if (studentId && (req.user.role === 'admin' || req.user.role === 'teacher')) {
    const stuBatches = await Batch.find({ students: studentId }).select('_id');
    andClauses.push({
      $or: [
        { assignedStudent: studentId },
        {
          classType: { $ne: 'one_to_one' },
          batch: { $in: stuBatches.map((b) => b._id) },
        },
      ],
    });
  }

  if (search) {
    andClauses.push({
      $or: [
        { title: { $regex: search, $options: 'i' } },
        { subject: { $regex: search, $options: 'i' } },
      ],
    });
  }

  if (andClauses.length > 0) {
    filter.$and = andClauses;
  }

  return filter;
};

export const getClasses = async (req, res) => {
  try {
    const filter = await buildRoleScopedClassFilter(req, req.query);

    const classes = await ClassSession.find(filter)
      .populate('course', 'title code classType maxStudentsPerSession')
      .populate('batch', 'name code students')
      .populate('teacher', 'name email avatar')
      .populate('assignedStudent', 'name email')
      .sort({ date: -1, startTime: 1 });

    res.json({ classes, livekitConfigured: isLiveKitConfigured() });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getCalendarData = async (req, res) => {
  try {
    const filter = await buildRoleScopedClassFilter(req, req.query);
    const settings = await PlatformSettings.findOne().select('teachersCanCancelClasses cancellationNoticeHours');

    const classes = await ClassSession.find(filter)
      .populate('course', 'title code classType maxStudentsPerSession')
      .populate('batch', 'name code students')
      .populate('teacher', 'name email avatar')
      .populate('assignedStudent', 'name email')
      .sort({ date: 1, startTime: 1 });

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const isTodayClass = (c) => c.date && new Date(c.date).toISOString().slice(0, 10) === todayStr;
    const todayClasses = classes.filter(isTodayClass);
    const weekClasses = classes.filter((c) => c.date && new Date(c.date) >= startOfWeek && new Date(c.date) <= endOfWeek);

    let filterOptions = { teachers: [], students: [], courses: [], batches: [] };
    let assignments = [];
    let widgets = {};

    if (req.user.role === 'admin') {
      const [teachers, students, courses, batches] = await Promise.all([
        User.find({ role: 'teacher', isActive: true }).select('name email').sort({ name: 1 }),
        User.find({ role: 'student', isActive: true }).select('name email').sort({ name: 1 }),
        Course.find().select('title code classType').sort({ title: 1 }),
        Batch.find().select('name code students teachers').sort({ name: 1 }),
      ]);
      filterOptions = { teachers, students, courses, batches };

      const teacherMap = new Map();
      todayClasses.forEach((c) => {
        const tid = String(c.teacher?._id || 'unassigned');
        if (!teacherMap.has(tid)) {
          teacherMap.set(tid, { teacherName: c.teacher?.name || 'Unassigned', total: 0, live: 0, completed: 0, cancelled: 0 });
        }
        const entry = teacherMap.get(tid);
        entry.total += 1;
        if (c.status === 'live') entry.live += 1;
        else if (c.status === 'completed') entry.completed += 1;
        else if (c.status === 'cancelled') entry.cancelled += 1;
      });

      widgets = {
        todayTotal: todayClasses.length,
        ongoing: classes.filter((c) => c.status === 'live').length,
        upcoming: classes.filter((c) => c.status === 'scheduled').length,
        cancelled: classes.filter((c) => c.status === 'cancelled').length,
        pendingCancellationReviews: classes.filter((c) => c.cancellationReviewStatus === 'pending_review').length,
        teacherDailySchedule: Array.from(teacherMap.values()),
      };
    } else if (req.user.role === 'teacher') {
      const batches = await Batch.find({ teachers: req.user._id }).select('name code students courses').populate('students', 'name email');
      const courses = await Course.find({ assignedTeachers: req.user._id }).select('title code classType');
      const stuMap = new Map();
      batches.forEach((b) => (b.students || []).forEach((s) => stuMap.set(String(s._id), s)));
      filterOptions = { teachers: [], students: Array.from(stuMap.values()), courses, batches };

      const nextUpcomingClass =
        classes.find((c) => ['scheduled', 'live'].includes(c.status) && new Date(c.scheduledStart || c.date) >= new Date(Date.now() - 3600000)) ||
        null;
      const weeklyMinutes = weekClasses
        .filter((c) => c.status !== 'cancelled')
        .reduce((sum, c) => sum + (c.scheduledDuration || 60), 0);

      widgets = {
        todayClassesCount: todayClasses.length,
        todayClasses: todayClasses.slice(0, 6),
        nextUpcomingClass,
        weeklyTeachingHours: Math.round((weeklyMinutes / 60) * 10) / 10,
        cancelledOrRescheduledCount: classes.filter((c) => c.status === 'cancelled' || (c.rescheduleCount || 0) > 0).length,
      };
    } else if (req.user.role === 'student') {
      const batches = await Batch.find({ students: req.user._id }).select('_id name code courses');
      const batchIds = batches.map((b) => b._id);
      const rawAssignments = await Assignment.find({ batch: { $in: batchIds }, status: 'active' })
        .populate('course', 'title code')
        .sort({ deadline: 1 });
      assignments = rawAssignments;

      const courseIds = new Set();
      classes.forEach((c) => {
        if (c.course?._id) courseIds.add(String(c.course._id));
      });
      const courses = await Course.find({ _id: { $in: Array.from(courseIds) } }).select('title code classType');
      filterOptions = { teachers: [], students: [], courses, batches };

      const nextUpcomingClass =
        classes.find((c) => ['scheduled', 'live'].includes(c.status) && new Date(c.scheduledStart || c.date) >= new Date(Date.now() - 3600000)) ||
        null;
      const upcomingAssignmentsCount = rawAssignments.filter((a) => new Date(a.deadline) >= now).length;

      widgets = {
        nextUpcomingClass,
        todayClassesCount: todayClasses.length,
        todayClasses: todayClasses.slice(0, 6),
        weeklyScheduleCount: weekClasses.length,
        upcomingAssignmentsCount,
      };
    }

    res.json({
      classes,
      assignments,
      widgets,
      filterOptions,
      permissions: {
        canCreate: ['admin', 'teacher'].includes(req.user.role),
        canEdit: ['admin', 'teacher'].includes(req.user.role),
        canDelete: req.user.role === 'admin',
        canCancel: req.user.role === 'admin' || (req.user.role === 'teacher' && settings?.teachersCanCancelClasses !== false),
        teachersCanCancelClasses: settings?.teachersCanCancelClasses !== false,
        cancellationNoticeHours: settings?.cancellationNoticeHours ?? 4,
      },
      livekitConfigured: isLiveKitConfigured(),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createClass = async (req, res) => {
  try {
    const {
      title,
      subject,
      description,
      course,
      batch,
      teacher,
      assignedStudent,
      classType: requestedClassType,
      date,
      startTime,
      endTime,
      scheduledDuration,
      status,
    } = req.body;

    if (!title || !subject || !course || !batch || !date || !startTime || !endTime) {
      return res.status(400).json({ message: 'Title, subject, course, batch, date, and times are required.' });
    }

    const [courseDoc, batchDoc] = await Promise.all([
      Course.findById(course).select('title classType maxStudentsPerSession'),
      Batch.findById(batch).select('name students'),
    ]);
    if (!courseDoc) return res.status(404).json({ message: 'Course not found.' });
    if (!batchDoc) return res.status(404).json({ message: 'Batch not found.' });

    const resolvedClassType = courseDoc.classType || requestedClassType || 'group';
    let resolvedStudent = assignedStudent || undefined;

    if (resolvedClassType === 'one_to_one') {
      if (!resolvedStudent) {
        if ((batchDoc.students || []).length === 1) {
          resolvedStudent = batchDoc.students[0];
        } else {
          return res.status(400).json({
            message: '1:1 Personal Classes require selecting the individual enrolled student for this session.',
          });
        }
      }
    }

    const assignedTeacher = req.user.role === 'teacher' ? req.user._id : teacher || req.user._id;
    const win = computeScheduledWindow(date, startTime, endTime, scheduledDuration);

    const session = new ClassSession({
      title,
      subject,
      description: description || '',
      course,
      batch,
      teacher: assignedTeacher,
      classType: resolvedClassType,
      assignedStudent: resolvedClassType === 'one_to_one' ? resolvedStudent : undefined,
      maxParticipants: resolvedClassType === 'one_to_one' ? 2 : courseDoc.maxStudentsPerSession || 100,
      date,
      startTime,
      endTime,
      scheduledStart: win.scheduledStart,
      scheduledEnd: win.scheduledEnd,
      scheduledDuration: win.scheduledDuration,
      status: status || 'scheduled',
      trackingStatus: isLiveKitConfigured() ? 'not_started' : 'not_configured',
    });

    session.livekitRoomId = `ruzann-class-${session._id}`;
    session.meetingUrl = `/classroom/${session._id}`;
    await session.save();

    const teacherUser = await User.findById(assignedTeacher).select('name');
    const targetStudents = getSessionTargetStudents(session, batchDoc);
    const fullLink = getPublicPortalUrl(session.meetingUrl);
    const dateStr = new Date(date).toLocaleDateString();

    if (targetStudents.length > 0) {
      const notif = await Notification.create({
        title: `New Class Scheduled: ${title}`,
        message: `${subject} (${resolvedClassType === 'one_to_one' ? '1:1 Personal' : 'Group'}) on ${dateStr} at ${startTime} (${win.scheduledDuration} mins) by ${teacherUser?.name || 'Instructor'}`,
        type: 'class',
        targetType: 'user',
        targetUsers: targetStudents,
        link: session.meetingUrl,
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), notif);

      await dispatchAutomatedWhatsApp({
        userIds: targetStudents,
        role: 'student',
        category: 'class_scheduled',
        preferenceKey: 'classes',
        text: `New Class Scheduled: "${title}" (${resolvedClassType === 'one_to_one' ? '1:1 Personal' : 'Group'}) with ${teacherUser?.name || 'Instructor'} on ${dateStr} at ${startTime} (${win.scheduledDuration} mins). Classroom link: ${fullLink}`,
        batch: batchDoc._id,
        course: courseDoc._id,
        idempotencyPrefix: `class-sched-${session._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    // Notify teacher if scheduled by Admin (or WhatsApp confirmation)
    if (String(assignedTeacher) !== String(req.user._id)) {
      const tNotif = await Notification.create({
        title: `New Class Assigned: ${title}`,
        message: `${subject} on ${dateStr} at ${startTime}. Room link: ${session.meetingUrl}`,
        type: 'class',
        targetType: 'user',
        targetUsers: [assignedTeacher],
        link: session.meetingUrl,
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), tNotif);
    }
    await dispatchAutomatedWhatsApp({
      userIds: [assignedTeacher],
      role: 'teacher',
      category: 'teacher_class_scheduled',
      preferenceKey: 'classes',
      text: `Class Scheduled: "${title}" (${resolvedClassType === 'one_to_one' ? '1:1 Personal' : 'Group'}) for ${batchDoc.name} on ${dateStr} at ${startTime}. Classroom link: ${fullLink}`,
      batch: batchDoc._id,
      course: courseDoc._id,
      idempotencyPrefix: `class-sched-teacher-${session._id}`,
      sentBy: req.user._id,
      io: req.app.get('io'),
    });

    await logActivity({
      user: req.user._id,
      action: 'SCHEDULE_CLASS',
      entityType: 'ClassSession',
      entityId: session._id,
      details: `Scheduled ${resolvedClassType} class "${title}" (${win.scheduledDuration} min)`,
      req,
    });

    const populated = await ClassSession.findById(session._id)
      .populate('course', 'title code classType maxStudentsPerSession')
      .populate('batch', 'name code')
      .populate('teacher', 'name email avatar')
      .populate('assignedStudent', 'name email');

    res.status(201).json({ classSession: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateClass = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (req.user.role === 'teacher' && String(session.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only edit your own classes.' });
    }

    if (req.body.status === 'cancelled' && session.status !== 'cancelled') {
      const updated = await applyCancellationPolicy({
        session,
        reason: req.body.cancellationReason || req.body.reason || 'Class cancelled',
        actorUser: req.user,
        io: req.app.get('io'),
        req,
      });
      return res.json({ classSession: updated });
    }

    const prevDate = session.date ? new Date(session.date).toISOString().slice(0, 10) : '';
    const prevStart = session.startTime;
    const prevEnd = session.endTime;
    const prevTeacher = String(session.teacher);

    const forbiddenForTeacher = [
      'actualTeacherDuration',
      'rawTeacherDuration',
      'graceCreditMinutes',
      'durationShortfall',
      'completionPercentage',
      'trackingStatus',
      'actualStart',
      'actualEnd',
      'teacherFirstJoin',
      'teacherLastLeave',
    ];
    const updates = { ...req.body };
    forbiddenForTeacher.forEach((k) => delete updates[k]);

    Object.assign(session, updates);

    if (updates.date || updates.startTime || updates.endTime || updates.scheduledDuration) {
      const win = computeScheduledWindow(
        session.date,
        session.startTime,
        session.endTime,
        updates.scheduledDuration || null
      );
      session.scheduledStart = win.scheduledStart;
      session.scheduledEnd = win.scheduledEnd;
      session.scheduledDuration = win.scheduledDuration;
    }

    if (!session.livekitRoomId) session.livekitRoomId = `ruzann-class-${session._id}`;
    if (!session.meetingUrl) session.meetingUrl = `/classroom/${session._id}`;

    await session.save();

    const newDate = session.date ? new Date(session.date).toISOString().slice(0, 10) : '';
    const timingChanged = prevDate !== newDate || prevStart !== session.startTime || prevEnd !== session.endTime;
    const teacherChanged = prevTeacher !== String(session.teacher);

    if (timingChanged) {
      session.rescheduleCount = (session.rescheduleCount || 0) + 1;
      session.lastRescheduledAt = new Date();
      session.lastRescheduledBy = req.user._id;
      if (Array.isArray(session.rescheduleRequests)) {
        session.rescheduleRequests.forEach((r) => {
          if (r.status === 'pending') r.status = 'approved';
        });
      }
      await session.save();
    }

    if (timingChanged || teacherChanged) {
      const batchDoc = await Batch.findById(session.batch).select('students');
      const teacherUser = await User.findById(session.teacher).select('name');
      const studentIds = getSessionTargetStudents(session, batchDoc);
      const dateStr = new Date(session.date).toLocaleDateString();
      const fullLink = getPublicPortalUrl(session.meetingUrl);

      if (studentIds.length > 0) {
        const title = timingChanged ? `Class Rescheduled: ${session.title}` : `Class Teacher Updated: ${session.title}`;
        const msg = `${session.title} (${dateStr}, ${session.startTime}–${session.endTime}) • Teacher: ${teacherUser?.name || 'Instructor'}. Link: ${fullLink}`;
        const notif = await Notification.create({
          title,
          message: msg,
          type: 'class',
          targetType: 'user',
          targetUsers: studentIds,
          link: session.meetingUrl,
          createdBy: req.user._id,
        });
        emitNotification(req.app.get('io'), notif);

        await dispatchAutomatedWhatsApp({
          userIds: studentIds,
          role: 'student',
          category: timingChanged ? 'class_rescheduled' : 'teacher_changed',
          preferenceKey: 'classes',
          text: `${title} — ${msg}`,
          batch: session.batch,
          course: session.course,
          idempotencyPrefix: `class-upd-${session._id}-${Date.now()}`,
          sentBy: req.user._id,
          io: req.app.get('io'),
        });
      }

      if (teacherChanged || (timingChanged && String(session.teacher) !== String(req.user._id))) {
        const tTitle = timingChanged ? `Class Rescheduled: ${session.title}` : `Assigned Class Updated: ${session.title}`;
        const tMsg = `${session.title} on ${dateStr} (${session.startTime}–${session.endTime}). Link: ${session.meetingUrl}`;
        const tNotif = await Notification.create({
          title: tTitle,
          message: tMsg,
          type: 'class',
          targetType: 'user',
          targetUsers: [session.teacher],
          link: session.meetingUrl,
          createdBy: req.user._id,
        });
        emitNotification(req.app.get('io'), tNotif);

        await dispatchAutomatedWhatsApp({
          userIds: [session.teacher],
          role: 'teacher',
          category: timingChanged ? 'class_rescheduled' : 'teacher_assigned_class',
          preferenceKey: 'classes',
          text: `${tTitle} — ${dateStr} at ${session.startTime}. Link: ${fullLink}`,
          batch: session.batch,
          course: session.course,
          idempotencyPrefix: `class-teacher-chg-${session._id}-${Date.now()}`,
          sentBy: req.user._id,
          io: req.app.get('io'),
        });
      }
    }

    await logActivity({
      user: req.user._id,
      action: timingChanged ? 'RESCHEDULE_CLASS' : 'UPDATE_CLASS',
      entityType: 'ClassSession',
      entityId: session._id,
      details: `${timingChanged ? 'Rescheduled' : 'Updated'} "${session.title}"`,
      req,
    });

    res.json({ classSession: session });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const cancelClassSession = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (req.user.role === 'teacher') {
      if (String(session.teacher) !== String(req.user._id)) {
        return res.status(403).json({ message: 'You can only cancel your own scheduled classes.' });
      }
      const settings = await PlatformSettings.findOne().select('teachersCanCancelClasses');
      if (settings && settings.teachersCanCancelClasses === false) {
        return res.status(403).json({
          message: 'Direct teacher cancellations are disabled by Admin Settings. Please submit a reschedule/cancellation request.',
        });
      }
      const reason = String(req.body.reason || req.body.cancellationReason || '').trim();
      if (!reason) {
        return res.status(400).json({ message: 'A cancellation reason is required.' });
      }
    }
    if (session.status === 'cancelled') {
      return res.status(400).json({ message: 'This class is already cancelled.' });
    }
    if (session.status === 'completed') {
      return res.status(400).json({ message: 'Completed classes cannot be cancelled.' });
    }

    const updated = await applyCancellationPolicy({
      session,
      reason: req.body.reason || req.body.cancellationReason,
      actorUser: req.user,
      io: req.app.get('io'),
      req,
    });

    res.json({ classSession: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const requestClassReschedule = async (req, res) => {
  try {
    const { requestedDate, requestedStartTime, requestedEndTime, reason } = req.body;
    const session = await ClassSession.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (req.user.role === 'teacher' && String(session.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only request rescheduling for your own classes.' });
    }
    if (session.status === 'completed' || session.isArchived) {
      return res.status(400).json({ message: 'Completed or archived classes cannot be rescheduled.' });
    }
    if (!String(reason || '').trim()) {
      return res.status(400).json({ message: 'Please provide a reason for requesting rescheduling.' });
    }

    session.rescheduleRequests.push({
      requestedBy: req.user._id,
      requestedDate: requestedDate ? new Date(requestedDate) : undefined,
      requestedStartTime: requestedStartTime || '',
      requestedEndTime: requestedEndTime || '',
      reason: reason.trim(),
      status: 'pending',
    });
    await session.save();

    const adminNotif = await Notification.create({
      title: `Reschedule Request: ${session.title}`,
      message: `${req.user.name} requested rescheduling${requestedDate ? ` to ${new Date(requestedDate).toLocaleDateString()} ${requestedStartTime || ''}` : ''}. Reason: ${reason.trim()}`,
      type: 'class',
      targetType: 'role',
      targetRole: 'admin',
      link: '/admin/calendar',
      createdBy: req.user._id,
    });
    emitNotification(req.app.get('io'), adminNotif);

    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    await dispatchAutomatedWhatsApp({
      userIds: admins.map((a) => a._id),
      role: 'admin',
      category: 'admin_reschedule_request',
      preferenceKey: 'classes',
      text: `Reschedule Request from ${req.user.name} for "${session.title}". Reason: ${reason.trim()}`,
      batch: session.batch,
      course: session.course,
      idempotencyPrefix: `resched-req-${session._id}-${Date.now()}`,
      sentBy: req.user._id,
      io: req.app.get('io'),
    });

    res.json({ classSession: session, message: 'Reschedule request sent to Super Admin.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteClass = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only Super Admin can delete or archive class records.' });
    }

    const session = await ClassSession.findById(req.params.id).populate('batch', 'students');
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    const mode = req.query.mode || req.body?.mode || 'archive';
    const reason = String(req.body?.reason || req.query?.reason || '').trim();

    if (mode === 'permanent') {
      if (session.status === 'completed' || session.status === 'live' || session.actualStart) {
        return res.status(400).json({
          message: 'Completed or started classes cannot be permanently deleted. Archive instead to preserve history.',
        });
      }
      const schedStart =
        session.scheduledStart ||
        computeScheduledWindow(session.date, session.startTime, session.endTime, session.scheduledDuration).scheduledStart;
      if (new Date(schedStart).getTime() <= Date.now()) {
        return res.status(400).json({
          message: 'Only future scheduled classes that have not started can be permanently deleted.',
        });
      }

      const [attCount, partCount, penaltyCount, reviewCount] = await Promise.all([
        Attendance.countDocuments({ classSession: session._id }),
        ClassParticipantSession.countDocuments({ classSessionId: session._id }),
        TeacherPenalty.countDocuments({ classSessionId: session._id }),
        TeacherClassReview.countDocuments({ classSessionId: session._id }),
      ]);

      if (attCount > 0 || partCount > 0 || penaltyCount > 0 || reviewCount > 0) {
        return res.status(400).json({
          message: 'Historical attendance, participant tracking, or penalty records exist for this class. Archiving instead of permanent deletion is required.',
        });
      }

      const studentIds = getSessionTargetStudents(session, session.batch);
      const notifyIds = [...new Set([...studentIds, String(session.teacher)])].filter(Boolean);
      const dateStr = new Date(session.date).toLocaleDateString();

      if (notifyIds.length > 0) {
        const notif = await Notification.create({
          title: `Scheduled Class Removed: ${session.title}`,
          message: `The future class "${session.title}" scheduled on ${dateStr} (${session.startTime}–${session.endTime}) has been removed by Super Admin.${reason ? ` Reason: ${reason}` : ''}`,
          type: 'class',
          targetType: 'user',
          targetUsers: notifyIds,
          link: '/student/classes',
          createdBy: req.user._id,
        });
        emitNotification(req.app.get('io'), notif);
      }

      await logActivity({
        user: req.user._id,
        action: 'PERMANENT_DELETE_CLASS',
        entityType: 'ClassSession',
        entityId: session._id,
        details: `Permanently deleted future class "${session.title}" (${dateStr} ${session.startTime}) by ${req.user.name}${reason ? ` | Reason: ${reason}` : ''}`,
        req,
      });

      await session.deleteOne();
      return res.json({ message: 'Scheduled future class permanently deleted.', mode: 'permanent' });
    }

    // Soft deletion / archive (preserves attendance, duration tracking, and penalty records)
    session.isArchived = true;
    session.archivedAt = new Date();
    session.archivedBy = req.user._id;
    session.archivedByRole = req.user.role;
    session.deletionReason = reason || 'Archived by Super Admin';
    if (session.status === 'scheduled') {
      session.status = 'cancelled';
      session.cancelledAt = new Date();
      session.cancelledBy = req.user._id;
      session.cancelledByRole = req.user.role;
      session.cancellationType = 'admin_cancelled';
      session.cancellationReason = session.deletionReason;
      session.cancellationReviewStatus = 'not_required';
    }
    await session.save();

    await logActivity({
      user: req.user._id,
      action: 'ARCHIVE_CLASS',
      entityType: 'ClassSession',
      entityId: session._id,
      details: `Archived class "${session.title}" by ${req.user.name}${reason ? ` | Reason: ${reason}` : ''}`,
      req,
    });

    res.json({ message: 'Class archived while preserving historical records.', mode: 'archive', classSession: session });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const startClassRoom = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.id)
      .populate('course', 'title code classType')
      .populate('batch', 'name code students');
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (req.user.role === 'teacher' && String(session.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Only the assigned teacher or Super Admin can start this class.' });
    }
    if (session.status === 'cancelled' || session.status === 'completed') {
      return res.status(400).json({ message: `Cannot start a ${session.status} class session.` });
    }

    if (!isLiveKitConfigured()) {
      return res.status(503).json({
        configured: false,
        message: 'LiveKit classroom integration is not configured. Please set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET.',
      });
    }

    if (!session.livekitRoomId) session.livekitRoomId = `ruzann-class-${session._id}`;
    if (!session.meetingUrl) session.meetingUrl = `/classroom/${session._id}`;

    const maxP = session.classType === 'one_to_one' ? 3 : (session.maxParticipants || 200) + 5;
    await ensureLiveKitRoom(session.livekitRoomId, 900, maxP);

    const now = new Date();
    session.status = 'live';
    if (!session.actualStart) session.actualStart = now;
    session.trackingStatus = 'in_progress';
    await session.save();

    await ClassEventLog.create({
      classSessionId: session._id,
      eventType: 'class_started_api',
      participantId: String(req.user._id),
      eventTimestamp: now,
      eventSource: 'server_api',
      verified: true,
      metadata: { startedByRole: req.user.role, livekitRoomId: session.livekitRoomId },
    });

    const targetStudents = getSessionTargetStudents(session, session.batch);
    const fullLink = getPublicPortalUrl(session.meetingUrl);

    if (targetStudents.length > 0) {
      const notif = await Notification.create({
        title: `Class is Live: ${session.title}`,
        message: `${session.subject} has started. Join now inside Ruzann Classroom.`,
        type: 'class',
        targetType: 'user',
        targetUsers: targetStudents,
        link: session.meetingUrl,
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), notif);

      await dispatchAutomatedWhatsApp({
        userIds: targetStudents,
        role: 'student',
        category: 'class_starting_soon',
        preferenceKey: 'classes',
        text: `Live Now: "${session.title}" (${session.subject}) has started! Join inside Ruzann Classroom: ${fullLink}`,
        batch: session.batch?._id,
        course: session.course?._id,
        idempotencyPrefix: `class-live-${session._id}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    res.json({ classSession: session, roomId: session.livekitRoomId, meetingUrl: session.meetingUrl });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const endClassRoom = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (req.user.role === 'teacher' && String(session.teacher) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Only the assigned teacher or Super Admin can end this class.' });
    }
    if (session.status === 'cancelled') {
      return res.status(400).json({ message: 'Cancelled class cannot be ended.' });
    }

    const now = new Date();
    session.status = 'completed';
    session.actualEnd = now;
    await session.save();

    if (isLiveKitConfigured() && session.livekitRoomId) {
      await closeLiveKitRoom(session.livekitRoomId);
    }

    await ClassParticipantSession.updateMany(
      { classSessionId: session._id, leaveTime: { $exists: false } },
      { $set: { leaveTime: now, disconnectReason: 'CLASS_ENDED_BY_HOST' } }
    );

    await ClassEventLog.create({
      classSessionId: session._id,
      eventType: 'class_ended_api',
      participantId: String(req.user._id),
      eventTimestamp: now,
      eventSource: 'server_api',
      verified: true,
      metadata: { endedByRole: req.user.role },
    });

    const result = await recalculateClassSessionMetrics(session._id, {
      finalize: true,
      livekitConfigured: isLiveKitConfigured(),
    });

    const updated = result?.session || session;

    if (updated.trackingStatus === 'incomplete_data') {
      await notifyTeacherAndAdmins({
        io: req.app.get('io'),
        teacherId: updated.teacher,
        adminNotify: true,
        title: `Incomplete Tracking Data: ${updated.title}`,
        message: `Live classroom ended with missing server-side LiveKit webhook events. Flagged for Super Admin review.`,
        type: 'monitoring',
        teacherLink: '/teacher/class-performance',
        adminLink: '/admin/monitoring',
        createdBy: req.user._id,
      });
    } else if (updated.durationShortfall > 0) {
      await notifyTeacherAndAdmins({
        io: req.app.get('io'),
        teacherId: updated.teacher,
        adminNotify: true,
        title: `Duration Shortfall Detected: ${updated.title}`,
        message: `Connected ${updated.actualTeacherDuration}/${updated.scheduledDuration} mins (Shortfall: ${updated.durationShortfall} mins). Pending Super Admin review.`,
        type: 'monitoring',
        teacherLink: '/teacher/class-performance',
        adminLink: '/admin/monitoring',
        createdBy: req.user._id,
      });
    } else {
      await notifyTeacherAndAdmins({
        io: req.app.get('io'),
        teacherId: updated.teacher,
        adminNotify: false,
        title: `Class Performance Report: ${updated.title}`,
        message: `Class completed with ${updated.completionPercentage}% verified connection duration.`,
        type: 'monitoring',
        teacherLink: '/teacher/class-performance',
        createdBy: req.user._id,
      });
    }

    res.json({
      classSession: updated,
      metrics: result?.metrics || null,
      review: result?.review || null,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getClassRoomToken = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.id)
      .populate('course', 'title code classType maxStudentsPerSession')
      .populate('batch', 'name code students')
      .populate('teacher', 'name email avatar')
      .populate('assignedStudent', 'name email');

    if (!session) return res.status(404).json({ message: 'Class session not found.' });

    if (session.status === 'cancelled') {
      return res.status(403).json({ message: 'This class session has been cancelled.' });
    }

    // Strict Role & ClassType Authorization
    if (req.user.role === 'teacher') {
      if (String(session.teacher?._id || session.teacher) !== String(req.user._id)) {
        return res.status(403).json({ message: 'You are not assigned to teach this class.' });
      }
    } else if (req.user.role === 'student') {
      if (session.status === 'completed') {
        return res.status(403).json({ message: 'This class session has already ended.' });
      }
      if (session.status === 'scheduled' && session.scheduledStart) {
        const settings = await PlatformSettings.findOne().select('classroomEarlyJoinMinutes');
        const earlyMinutes = settings?.classroomEarlyJoinMinutes ?? 15;
        const earliestJoinAt = new Date(new Date(session.scheduledStart).getTime() - earlyMinutes * 60 * 1000);
        if (Date.now() < earliestJoinAt.getTime()) {
          return res.status(403).json({
            message: `Classroom opens ${earlyMinutes} minutes before the scheduled start time.`,
          });
        }
      }

      const batchStudents = (session.batch?.students || []).map((id) => String(id));
      if (session.classType === 'one_to_one') {
        if (session.assignedStudent) {
          if (String(session.assignedStudent._id || session.assignedStudent) !== String(req.user._id)) {
            return res.status(403).json({ message: 'This 1:1 personal class is assigned to another student.' });
          }
        } else if (!batchStudents.includes(String(req.user._id))) {
          return res.status(403).json({ message: 'You are not enrolled in this 1:1 class.' });
        }

        // Enforce 1-student limit for 1:1 session
        const activeOtherStudent = await ClassParticipantSession.findOne({
          classSessionId: session._id,
          role: 'student',
          leaveTime: { $exists: false },
          userId: { $ne: req.user._id },
        });
        if (activeOtherStudent) {
          return res.status(403).json({ message: 'This 1:1 personal session already has an active student.' });
        }
      } else {
        if (!batchStudents.includes(String(req.user._id))) {
          return res.status(403).json({ message: 'You are not enrolled in this class batch.' });
        }
        const activeStudentsCount = await ClassParticipantSession.countDocuments({
          classSessionId: session._id,
          role: 'student',
          leaveTime: { $exists: false },
          userId: { $ne: req.user._id },
        });
        const maxStudents = session.course?.maxStudentsPerSession || session.maxParticipants || 100;
        if (activeStudentsCount >= maxStudents) {
          return res.status(403).json({ message: 'This group classroom has reached its maximum participant limit.' });
        }
      }
    }

    const lkConfig = getLiveKitConfig();
    if (!lkConfig.configured) {
      return res.json({
        configured: false,
        message: 'LiveKit video classroom integration is not configured on the server.',
        classSession: {
          _id: session._id,
          title: session.title,
          subject: session.subject,
          classType: session.classType,
          status: session.status,
          scheduledDuration: session.scheduledDuration,
          startTime: session.startTime,
          endTime: session.endTime,
          date: session.date,
          course: session.course,
          batch: session.batch ? { _id: session.batch._id, name: session.batch.name, code: session.batch.code } : null,
          teacher: session.teacher,
          assignedStudent: session.assignedStudent || null,
        },
      });
    }

    if (session.status === 'cancelled' || session.status === 'completed') {
      return res.status(400).json({
        configured: true,
        message: `This class has been ${session.status}.`,
        classSession: session,
      });
    }

    if (!session.livekitRoomId) session.livekitRoomId = `ruzann-class-${session._id}`;
    if (!session.meetingUrl) session.meetingUrl = `/classroom/${session._id}`;
    if (session.isModified()) await session.save();

    const participantIdentity = `${req.user.role}:${req.user._id}`;
    const token = await createClassroomToken({
      roomName: session.livekitRoomId,
      identity: participantIdentity,
      name: req.user.name,
      role: req.user.role,
      metadata: {
        userId: String(req.user._id),
        classSessionId: String(session._id),
        classType: session.classType,
      },
    });

    await ClassEventLog.create({
      classSessionId: session._id,
      eventType: 'token_issued',
      participantId: participantIdentity,
      eventTimestamp: new Date(),
      eventSource: 'server_api',
      verified: true,
      metadata: { role: req.user.role, userId: String(req.user._id), classType: session.classType },
    });

    res.json({
      configured: true,
      livekitUrl: lkConfig.url,
      token,
      roomId: session.livekitRoomId,
      meetingUrl: session.meetingUrl,
      role: req.user.role,
      participantIdentity,
      classSession: {
        _id: session._id,
        title: session.title,
        subject: session.subject,
        description: session.description,
        classType: session.classType,
        status: session.status,
        scheduledDuration: session.scheduledDuration,
        scheduledStart: session.scheduledStart,
        scheduledEnd: session.scheduledEnd,
        startTime: session.startTime,
        endTime: session.endTime,
        date: session.date,
        course: session.course,
        batch: session.batch ? { _id: session.batch._id, name: session.batch.name, code: session.batch.code, studentCount: session.batch.students?.length || 0 } : null,
        teacher: session.teacher,
        assignedStudent: session.assignedStudent || null,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
