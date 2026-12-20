import User from '../models/User.js';
import TeacherProfile from '../models/TeacherProfile.js';
import Batch from '../models/Batch.js';
import Course from '../models/Course.js';
import ClassSession from '../models/ClassSession.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Notification from '../models/Notification.js';
import Attendance from '../models/Attendance.js';
import Enrollment from '../models/Enrollment.js';
import { logActivity } from '../utils/helpers.js';

export const getTeachers = async (req, res) => {
  try {
    const { search = '', status } = req.query;
    const filter = { role: 'teacher' };
    if (status === 'active') filter.isActive = true;
    if (status === 'inactive') filter.isActive = false;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 });
    const profiles = await TeacherProfile.find({ user: { $in: users.map((u) => u._id) } });
    const profileMap = new Map(profiles.map((p) => [String(p.user), p]));

    const batches = await Batch.find({ teachers: { $in: users.map((u) => u._id) } }).select('name code teachers students');

    const teachers = users.map((u) => {
      const assignedBatches = batches.filter((b) => b.teachers.some((t) => String(t) === String(u._id)));
      const studentSet = new Set();
      assignedBatches.forEach((b) => b.students.forEach((s) => studentSet.add(String(s))));
      return {
        ...u.toObject(),
        profile: profileMap.get(String(u._id)) || null,
        batchCount: assignedBatches.length,
        studentCount: studentSet.size,
      };
    });

    res.json({ teachers });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createTeacher = async (req, res) => {
  try {
    const { name, email, password, phone, specialization, qualification, experienceYears, bio } = req.body;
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
      role: 'teacher',
    });

    const count = await TeacherProfile.countDocuments();
    const profile = await TeacherProfile.create({
      user: user._id,
      employeeId: `RZN-TCH-${String(count + 101)}`,
      specialization: specialization || '',
      qualification: qualification || '',
      experienceYears: Number(experienceYears) || 0,
      bio: bio || '',
    });

    await logActivity({
      user: req.user._id,
      action: 'CREATE_TEACHER',
      entityType: 'User',
      entityId: user._id,
      details: `Created teacher ${user.email}`,
      req,
    });

    const userObj = user.toObject();
    delete userObj.password;
    res.status(201).json({ teacher: userObj, profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateTeacher = async (req, res) => {
  try {
    const { name, email, phone, isActive, specialization, qualification, experienceYears, bio, resetPassword } = req.body;
    const user = await User.findOne({ _id: req.params.id, role: 'teacher' });
    if (!user) return res.status(404).json({ message: 'Teacher not found.' });

    if (name !== undefined) user.name = name;
    if (email !== undefined) user.email = email.toLowerCase().trim();
    if (phone !== undefined) user.phone = phone;
    if (isActive !== undefined) user.isActive = isActive;
    if (resetPassword && resetPassword.length >= 6) user.password = resetPassword;
    await user.save();

    const profile = await TeacherProfile.findOneAndUpdate(
      { user: user._id },
      {
        ...(specialization !== undefined ? { specialization } : {}),
        ...(qualification !== undefined ? { qualification } : {}),
        ...(experienceYears !== undefined ? { experienceYears: Number(experienceYears) } : {}),
        ...(bio !== undefined ? { bio } : {}),
      },
      { new: true, upsert: true }
    );

    const userObj = user.toObject();
    delete userObj.password;
    res.json({ teacher: userObj, profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMyTeacherDashboard = async (req, res) => {
  try {
    const teacherId = req.user._id;
    const batches = await Batch.find({ teachers: teacherId })
      .populate('courses', 'title code')
      .populate('program', 'name');

    const studentSet = new Set();
    const courseSet = new Set();
    batches.forEach((b) => {
      b.students.forEach((s) => studentSet.add(String(s)));
      b.courses.forEach((c) => courseSet.add(String(c._id)));
    });

    const assignedCourses = await Course.find({ assignedTeachers: teacherId }).select('_id title');
    assignedCourses.forEach((c) => courseSet.add(String(c._id)));

    const upcomingClasses = await ClassSession.find({
      teacher: teacherId,
      isArchived: { $ne: true },
      status: { $in: ['scheduled', 'live'] },
    })
      .populate('course', 'title')
      .populate('batch', 'name code')
      .sort({ date: 1, startTime: 1 })
      .limit(5);

    const myAssignments = await Assignment.find({ teacher: teacherId }).select('_id title');
    const assignmentIds = myAssignments.map((a) => a._id);

    const pendingEvaluations = await Submission.countDocuments({
      assignment: { $in: assignmentIds },
      status: { $in: ['Submitted', 'Under Review'] },
    });

    const recentSubmissions = await Submission.find({ assignment: { $in: assignmentIds } })
      .populate('student', 'name email avatar')
      .populate('assignment', 'title maxMarks')
      .sort({ submittedAt: -1 })
      .limit(6);

    const recentNotifications = await Notification.find({
      $or: [
        { targetType: 'all' },
        { targetType: 'role', targetRole: 'teacher' },
        { targetType: 'user', targetUsers: teacherId },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      stats: {
        totalStudents: studentSet.size,
        totalBatches: batches.length,
        totalCourses: courseSet.size,
        pendingEvaluations,
      },
      upcomingClasses,
      recentSubmissions,
      recentNotifications,
      batches,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMyBatches = async (req, res) => {
  try {
    const batches = await Batch.find({ teachers: req.user._id })
      .populate('program', 'name gradeRange')
      .populate('courses', 'title code thumbnail')
      .populate('students', 'name email phone avatar isActive');
    res.json({ batches });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTeacherStudentPerformance = async (req, res) => {
  try {
    const batches = await Batch.find({ teachers: req.user._id }).populate('students', 'name email avatar');
    const batchIds = batches.map((b) => b._id);

    const studentMap = new Map();
    batches.forEach((b) => {
      b.students.forEach((s) => {
        if (!studentMap.has(String(s._id))) {
          studentMap.set(String(s._id), {
            student: s,
            batchName: b.name,
            attendancePresent: 0,
            attendanceTotal: 0,
            submissionsCount: 0,
            evaluatedCount: 0,
            avgMarks: 0,
            totalMarks: 0,
            avgProgress: 0,
          });
        }
      });
    });

    const attendanceDocs = await Attendance.find({ batch: { $in: batchIds } });
    attendanceDocs.forEach((doc) => {
      doc.records.forEach((r) => {
        const entry = studentMap.get(String(r.student));
        if (entry) {
          entry.attendanceTotal += 1;
          if (r.status === 'present' || r.status === 'late') entry.attendancePresent += 1;
        }
      });
    });

    const submissions = await Submission.find({ batch: { $in: batchIds } });
    submissions.forEach((sub) => {
      const entry = studentMap.get(String(sub.student));
      if (entry) {
        entry.submissionsCount += 1;
        if (sub.status === 'Evaluated' && typeof sub.marks === 'number') {
          entry.evaluatedCount += 1;
          entry.totalMarks += sub.marks;
        }
      }
    });

    const enrollments = await Enrollment.find({ batch: { $in: batchIds } });
    const progressMap = new Map();
    enrollments.forEach((e) => {
      const key = String(e.student);
      if (!progressMap.has(key)) progressMap.set(key, []);
      progressMap.get(key).push(e.progressPercent || 0);
    });

    const performance = Array.from(studentMap.values()).map((item) => {
      const progresses = progressMap.get(String(item.student._id)) || [];
      const avgProgress = progresses.length
        ? Math.round(progresses.reduce((a, b) => a + b, 0) / progresses.length)
        : 0;
      return {
        ...item,
        attendanceRate:
          item.attendanceTotal > 0 ? Math.round((item.attendancePresent / item.attendanceTotal) * 100) : 100,
        avgMarks: item.evaluatedCount > 0 ? Math.round(item.totalMarks / item.evaluatedCount) : 0,
        avgProgress,
      };
    });

    res.json({ performance });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTeacherById = async (req, res) => {
  try {
    const teacher = await User.findOne({ _id: req.params.id, role: 'teacher' }).select('-password');
    if (!teacher) return res.status(404).json({ message: 'Teacher not found.' });

    const [profile, batches, courses, classes, assignments] = await Promise.all([
      TeacherProfile.findOne({ user: teacher._id }),
      Batch.find({ teachers: teacher._id })
        .populate('program', 'name')
        .populate('courses', 'title code')
        .populate('students', 'name email'),
      Course.find({ assignedTeachers: teacher._id }).select('title code category status duration'),
      ClassSession.find({ teacher: teacher._id })
        .populate('course', 'title code')
        .populate('batch', 'name code')
        .sort({ date: -1 })
        .limit(20),
      Assignment.find({ teacher: teacher._id })
        .populate('course', 'title code')
        .populate('batch', 'name code')
        .sort({ deadline: -1 })
        .limit(20),
    ]);

    res.json({ teacher, profile, batches, courses, classes, assignments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
