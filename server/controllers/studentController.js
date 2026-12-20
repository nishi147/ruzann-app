import User from '../models/User.js';
import StudentProfile from '../models/StudentProfile.js';
import Enrollment from '../models/Enrollment.js';
import Batch from '../models/Batch.js';
import ClassSession from '../models/ClassSession.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Attendance from '../models/Attendance.js';
import Notification from '../models/Notification.js';
import Course from '../models/Course.js';
import Payment from '../models/Payment.js';
import Certificate from '../models/Certificate.js';
import StudyMaterial from '../models/StudyMaterial.js';
import { persistUploadedFile } from '../middleware/upload.js';
import { logActivity, emitNotification } from '../utils/helpers.js';
import { dispatchAutomatedWhatsApp } from '../utils/zomoWhatsapp.js';

export const getStudents = async (req, res) => {
  try {
    const { search = '', status, batchId, programId, page = 1, limit = 20 } = req.query;
    const userFilter = { role: 'student' };
    if (status === 'active') userFilter.isActive = true;
    if (status === 'inactive') userFilter.isActive = false;
    if (search) {
      const matchingProfiles = await StudentProfile.find({
        studentId: { $regex: search, $options: 'i' },
      }).select('user');
      const idMatches = matchingProfiles.map((p) => p.user);
      userFilter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        ...(idMatches.length > 0 ? [{ _id: { $in: idMatches } }] : []),
      ];
    }

    const users = await User.find(userFilter).select('-password').sort({ createdAt: -1 });
    const userIds = users.map((u) => u._id);

    const profileFilter = { user: { $in: userIds } };
    if (batchId) profileFilter.batch = batchId;
    if (programId) profileFilter.program = programId;

    const profiles = await StudentProfile.find(profileFilter)
      .populate('program', 'name gradeRange')
      .populate('batch', 'name code')
      .populate('pendingBatch', 'name code');

    const profileMap = new Map(profiles.map((p) => [String(p.user), p]));
    let combined = users
      .filter((u) => (!batchId && !programId ? true : profileMap.has(String(u._id))))
      .map((u) => ({
        ...u.toObject(),
        profile: profileMap.get(String(u._id)) || null,
      }));

    const total = combined.length;
    const skip = (Number(page) - 1) * Number(limit);
    const paginated = combined.slice(skip, skip + Number(limit));

    res.json({
      students: paginated,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)) || 1,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStudentById = async (req, res) => {
  try {
    const user = await User.findOne({ _id: req.params.id, role: 'student' }).select('-password');
    if (!user) return res.status(404).json({ message: 'Student not found.' });

    const [profile, enrollments, submissions, attendanceDocs, payments, certificates] = await Promise.all([
      StudentProfile.findOne({ user: user._id })
        .populate('program', 'name gradeRange')
        .populate('batch', 'name code scheduleSummary')
        .populate('pendingBatch', 'name code'),
      Enrollment.find({ student: user._id }).populate('course', 'title code thumbnail category duration'),
      Submission.find({ student: user._id })
        .populate({
          path: 'assignment',
          select: 'title maxMarks deadline course',
          populate: { path: 'course', select: 'title code' },
        })
        .sort({ submittedAt: -1 }),
      Attendance.find({ 'records.student': user._id })
        .populate('classSession', 'title subject date startTime')
        .populate('course', 'title code')
        .sort({ date: -1 }),
      Payment.find({ student: user._id }).populate('course', 'title code').sort({ createdAt: -1 }),
      Certificate.find({ student: user._id }).populate('course', 'title code').sort({ issuedAt: -1 }),
    ]);

    let total = 0;
    let present = 0;
    let late = 0;
    let absent = 0;
    const attendanceHistory = [];

    attendanceDocs.forEach((doc) => {
      const rec = doc.records.find((r) => String(r.student) === String(user._id));
      if (!rec) return;
      total += 1;
      if (rec.status === 'present') present += 1;
      else if (rec.status === 'late') late += 1;
      else absent += 1;
      attendanceHistory.push({
        _id: doc._id,
        date: doc.date,
        classTitle: doc.classSession?.title || 'Class Session',
        courseTitle: doc.course?.title || 'Course',
        status: rec.status,
      });
    });

    const attended = present + late;
    const attendanceSummary = {
      total,
      attended,
      present,
      late,
      absent,
      percentage: total > 0 ? Math.round((attended / total) * 100) : 100,
      history: attendanceHistory.slice(0, 12),
    };

    res.json({ student: user, profile, enrollments, submissions, attendanceSummary, payments, certificates });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createStudent = async (req, res) => {
  try {
    const { name, email, password, phone, dateOfBirth, program, batch, courseIds = [], guardianName, guardianPhone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) return res.status(409).json({ message: 'Email already in use.' });

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone || '',
      role: 'student',
    });

    const count = await StudentProfile.countDocuments();
    const profile = await StudentProfile.create({
      user: user._id,
      studentId: `RZN-STU-${String(count + 1001)}`,
      dateOfBirth: dateOfBirth || undefined,
      program: program || undefined,
      batch: batch || undefined,
      guardianName: guardianName || '',
      guardianPhone: guardianPhone || '',
    });

    if (batch) {
      await Batch.findByIdAndUpdate(batch, { $addToSet: { students: user._id } });
      profile.pendingBatch = undefined;
      profile.batchApprovalStatus = 'approved';
    }

    if (Array.isArray(courseIds) && courseIds.length > 0) {
      const enrollDocs = courseIds.map((cId) => ({
        student: user._id,
        course: cId,
        batch: batch || undefined,
      }));
      await Enrollment.insertMany(enrollDocs, { ordered: false }).catch(() => {});
    }

    await logActivity({
      user: req.user._id,
      action: 'CREATE_STUDENT',
      entityType: 'User',
      entityId: user._id,
      details: `Created student ${user.email}`,
      req,
    });

    if (batch) {
      await profile.save();
    }

    const stuNotif = await Notification.create({
      title: 'Welcome to RUZANN!',
      message: `Your student account (${profile.studentId}) has been created.${batch ? ' You have been assigned to a batch.' : ''}`,
      type: 'system',
      targetType: 'user',
      targetUsers: [user._id],
      link: '/student',
      createdBy: req.user._id,
    });
    emitNotification(req.app.get('io'), stuNotif);

    await dispatchAutomatedWhatsApp({
      userIds: [user._id],
      role: 'student',
      category: batch ? 'batch_assigned' : 'student_registered',
      preferenceKey: 'classes',
      text: `Welcome to RUZANN, ${user.name}! Your account (${profile.studentId}) is active${batch ? ' and your batch enrollment has been confirmed' : ''}.`,
      batch: batch || null,
      idempotencyPrefix: `stu-create-${user._id}`,
      sentBy: req.user._id,
      io: req.app.get('io'),
    });

    const userObj = user.toObject();
    delete userObj.password;
    res.status(201).json({ student: userObj, profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateStudent = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      isActive,
      dateOfBirth,
      program,
      batch,
      guardianName,
      guardianPhone,
      address,
      country,
      resetPassword,
      courseIds,
      syncCourses,
      batchApprovalAction,
    } = req.body;
    const user = await User.findOne({ _id: req.params.id, role: 'student' });
    if (!user) return res.status(404).json({ message: 'Student not found.' });

    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email.toLowerCase().trim();
    if (phone !== undefined) user.phone = phone;
    if (isActive !== undefined) user.isActive = isActive;
    if (resetPassword && resetPassword.length >= 6) {
      user.password = resetPassword;
    }
    await user.save();

    let profile = await StudentProfile.findOne({ user: user._id });
    if (!profile) {
      const count = await StudentProfile.countDocuments();
      profile = new StudentProfile({ user: user._id, studentId: `RZN-STU-${String(count + 1001)}` });
    }

    const prevBatchId = profile.batch ? String(profile.batch) : '';
    let newlyAssignedBatchId = null;

    if (batchApprovalAction === 'approve' && profile.pendingBatch) {
      const targetBatch = await Batch.findById(profile.pendingBatch);
      if (targetBatch) {
        if (profile.batch && String(profile.batch) !== String(targetBatch._id)) {
          await Batch.findByIdAndUpdate(profile.batch, { $pull: { students: user._id } });
        }
        await Batch.findByIdAndUpdate(targetBatch._id, { $addToSet: { students: user._id } });
        profile.batch = targetBatch._id;
        newlyAssignedBatchId = targetBatch._id;
        if (targetBatch.program) profile.program = targetBatch.program;
        profile.pendingBatch = undefined;
        profile.batchApprovalStatus = 'approved';

        if (Array.isArray(targetBatch.courses)) {
          for (const cId of targetBatch.courses) {
            await Enrollment.findOneAndUpdate(
              { student: user._id, course: cId },
              { student: user._id, course: cId, batch: targetBatch._id },
              { upsert: true }
            );
          }
        }
      }
    } else if (batchApprovalAction === 'reject') {
      profile.pendingBatch = undefined;
      profile.batchApprovalStatus = 'rejected';
    } else {
      if (profile.batch && batch !== undefined && String(profile.batch) !== String(batch)) {
        await Batch.findByIdAndUpdate(profile.batch, { $pull: { students: user._id } });
      }
      if (batch) {
        await Batch.findByIdAndUpdate(batch, { $addToSet: { students: user._id } });
        profile.pendingBatch = undefined;
        profile.batchApprovalStatus = 'approved';
        if (String(batch) !== prevBatchId) {
          newlyAssignedBatchId = batch;
        }
      }
      if (program !== undefined) profile.program = program || undefined;
      if (batch !== undefined) profile.batch = batch || undefined;
    }

    if (dateOfBirth !== undefined) profile.dateOfBirth = dateOfBirth || undefined;
    if (guardianName !== undefined) profile.guardianName = guardianName;
    if (guardianPhone !== undefined) profile.guardianPhone = guardianPhone;
    if (address !== undefined) profile.address = address;
    if (country !== undefined) profile.country = country;
    await profile.save();

    if (Array.isArray(courseIds)) {
      if (syncCourses) {
        await Enrollment.deleteMany({ student: user._id, course: { $nin: courseIds } });
      }
      for (const cId of courseIds) {
        await Enrollment.findOneAndUpdate(
          { student: user._id, course: cId },
          { student: user._id, course: cId, batch: profile.batch },
          { upsert: true, new: true }
        );
      }
    }

    if (newlyAssignedBatchId) {
      const assignedBatchDoc = await Batch.findById(newlyAssignedBatchId).select('name');
      const bNotif = await Notification.create({
        title: `Batch Confirmed: ${assignedBatchDoc?.name || 'New Batch'}`,
        message: `You have been enrolled in batch ${assignedBatchDoc?.name || ''}.`,
        type: 'system',
        targetType: 'user',
        targetUsers: [user._id],
        link: '/student/courses',
        createdBy: req.user._id,
      });
      emitNotification(req.app.get('io'), bNotif);

      await dispatchAutomatedWhatsApp({
        userIds: [user._id],
        role: 'student',
        category: 'batch_assigned',
        preferenceKey: 'classes',
        text: `RUZANN Enrollment Confirmed: You are now enrolled in batch "${assignedBatchDoc?.name || ''}". Log in to view your schedule.`,
        batch: newlyAssignedBatchId,
        idempotencyPrefix: `stu-batch-${user._id}-${newlyAssignedBatchId}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    } else if (Array.isArray(courseIds) && courseIds.length > 0) {
      await dispatchAutomatedWhatsApp({
        userIds: [user._id],
        role: 'student',
        category: 'enrollment_confirmed',
        preferenceKey: 'classes',
        text: `RUZANN Course Enrollment Updated: ${courseIds.length} course(s) are now active on your learning portal.`,
        batch: profile.batch || null,
        idempotencyPrefix: `stu-enroll-${user._id}-${courseIds.length}-${Date.now()}`,
        sentBy: req.user._id,
        io: req.app.get('io'),
      });
    }

    const userObj = user.toObject();
    delete userObj.password;
    res.json({ student: userObj, profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteStudent = async (req, res) => {
  try {
    const user = await User.findOne({ _id: req.params.id, role: 'student' });
    if (!user) return res.status(404).json({ message: 'Student not found.' });

    user.isActive = false;
    await user.save({ validateBeforeSave: false });
    res.json({ message: 'Student account deactivated.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMyStudentDashboard = async (req, res) => {
  try {
    const studentId = req.user._id;
    const profile = await StudentProfile.findOne({ user: studentId })
      .populate('program', 'name gradeRange')
      .populate('batch', 'name code');

    const enrollments = await Enrollment.find({ student: studentId, status: { $ne: 'dropped' } })
      .populate('course', 'title code thumbnail category modules materials');

    const batches = await Batch.find({ students: studentId }).select('_id name code');
    const batchIds = batches.map((b) => b._id);

    const now = new Date();
    const upcomingClasses = await ClassSession.find({
      batch: { $in: batchIds },
      isArchived: { $ne: true },
      date: { $gte: new Date(now.setHours(0, 0, 0, 0)) },
      status: { $in: ['scheduled', 'live'] },
    })
      .populate('course', 'title')
      .populate('teacher', 'name avatar')
      .sort({ date: 1, startTime: 1 })
      .limit(5);

    const activeClassesCount = await ClassSession.countDocuments({
      batch: { $in: batchIds },
      isArchived: { $ne: true },
      status: { $in: ['scheduled', 'live'] },
    });

    const assignments = await Assignment.find({ batch: { $in: batchIds }, status: 'active' })
      .populate('course', 'title')
      .sort({ deadline: 1 });
    const submissions = await Submission.find({ student: studentId });
    const subMap = new Map(submissions.map((s) => [String(s.assignment), s]));

    let pendingAssignments = 0;
    let completedAssignments = 0;
    const upcomingDeadlines = [];

    assignments.forEach((a) => {
      const sub = subMap.get(String(a._id));
      if (sub && ['Submitted', 'Under Review', 'Evaluated'].includes(sub.status)) {
        completedAssignments += 1;
      } else {
        pendingAssignments += 1;
        if (new Date(a.deadline) >= new Date()) {
          upcomingDeadlines.push({ ...a.toObject(), submissionStatus: sub?.status || 'Pending' });
        }
      }
    });

    const attendanceDocs = await Attendance.find({ 'records.student': studentId });
    let totalClasses = 0;
    let attended = 0;
    attendanceDocs.forEach((doc) => {
      const rec = doc.records.find((r) => String(r.student) === String(studentId));
      if (rec) {
        totalClasses += 1;
        if (rec.status === 'present' || rec.status === 'late') attended += 1;
      }
    });
    const attendancePercentage = totalClasses > 0 ? Math.round((attended / totalClasses) * 100) : 100;

    const avgProgress =
      enrollments.length > 0
        ? Math.round(enrollments.reduce((sum, e) => sum + (e.progressPercent || 0), 0) / enrollments.length)
        : 0;

    const recentAnnouncements = await Notification.find({
      $or: [
        { targetType: 'all' },
        { targetType: 'role', targetRole: 'student' },
        { targetType: 'batch', targetBatch: { $in: batchIds } },
        { targetType: 'user', targetUsers: studentId },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(5);

    const enrolledCourseIds = enrollments.map((e) => e.course?._id || e.course).filter(Boolean);
    const publishedMaterials = await StudyMaterial.find({
      status: 'published',
      course: { $in: enrolledCourseIds },
      $or: [
        {
          $and: [
            { $or: [{ batch: { $exists: false } }, { batch: null }] },
            { $or: [{ publishedBatches: { $exists: false } }, { publishedBatches: { $size: 0 } }] },
          ],
        },
        ...(batchIds.length > 0 ? [{ batch: { $in: batchIds } }, { publishedBatches: { $in: batchIds } }] : []),
      ],
    })
      .populate('course', 'title')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(5)
      .lean();

    const recentMaterials = publishedMaterials.map((m) => ({
      ...m,
      courseTitle: m.course?.title || 'Course',
      courseId: m.course?._id || m.course,
    }));

    res.json({
      profile,
      stats: {
        totalCourses: enrollments.length,
        activeClasses: activeClassesCount,
        pendingAssignments,
        completedAssignments,
        attendancePercentage,
        courseProgress: avgProgress,
      },
      upcomingClasses,
      upcomingDeadlines: upcomingDeadlines.slice(0, 5),
      recentAnnouncements,
      recentMaterials: recentMaterials.slice(0, 5),
      enrollments,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateMyStudentProfile = async (req, res) => {
  try {
    const { name, phone, dateOfBirth, address, guardianName, guardianPhone, whatsappOptIn, whatsappPreferences } = req.body;
    const user = await User.findById(req.user._id);
    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (whatsappOptIn !== undefined) {
      user.whatsappOptIn = whatsappOptIn === true || whatsappOptIn === 'true';
    }
    if (whatsappPreferences && typeof whatsappPreferences === 'object') {
      user.whatsappPreferences = {
        ...user.whatsappPreferences,
        ...whatsappPreferences,
      };
    }
    if (req.file) {
      const uploaded = await persistUploadedFile(req.file, 'ruzann/avatars');
      user.avatar = uploaded.url;
    }
    await user.save();

    const profile = await StudentProfile.findOneAndUpdate(
      { user: req.user._id },
      {
        ...(dateOfBirth ? { dateOfBirth } : {}),
        ...(address !== undefined ? { address } : {}),
        ...(guardianName !== undefined ? { guardianName } : {}),
        ...(guardianPhone !== undefined ? { guardianPhone } : {}),
      },
      { new: true }
    )
      .populate('program', 'name gradeRange')
      .populate('batch', 'name code');

    const userObj = user.toObject();
    delete userObj.password;
    res.json({ user: userObj, profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMyCourses = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ student: req.user._id, status: { $ne: 'dropped' } })
      .populate({
        path: 'course',
        populate: { path: 'assignedTeachers', select: 'name email avatar' },
      })
      .populate('batch', 'name code');
    res.json({ enrollments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const toggleLessonCompletion = async (req, res) => {
  try {
    const { courseId, lessonId } = req.params;
    const enrollment = await Enrollment.findOne({ student: req.user._id, course: courseId });
    if (!enrollment) return res.status(404).json({ message: 'Enrollment not found.' });

    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ message: 'Course not found.' });

    const totalLessons = course.modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
    const exists = enrollment.completedLessons.some((id) => String(id) === String(lessonId));

    if (exists) {
      enrollment.completedLessons = enrollment.completedLessons.filter((id) => String(id) !== String(lessonId));
    } else {
      enrollment.completedLessons.push(lessonId);
    }

    enrollment.progressPercent =
      totalLessons > 0 ? Math.min(100, Math.round((enrollment.completedLessons.length / totalLessons) * 100)) : 0;
    if (enrollment.progressPercent === 100) enrollment.status = 'completed';
    else enrollment.status = 'active';

    await enrollment.save();
    res.json({ enrollment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
