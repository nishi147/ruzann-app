import User from '../models/User.js';
import Course from '../models/Course.js';
import Batch from '../models/Batch.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import ClassSession from '../models/ClassSession.js';
import Attendance from '../models/Attendance.js';
import Enrollment from '../models/Enrollment.js';
import Payment from '../models/Payment.js';
import Certificate from '../models/Certificate.js';
import SupportTicket from '../models/SupportTicket.js';
import ActivityLog from '../models/ActivityLog.js';
import PlatformSettings from '../models/PlatformSettings.js';
import StudentProfile from '../models/StudentProfile.js';
import Program from '../models/Program.js';

export const getAdminOverview = async (req, res) => {
  try {
    const [
      totalStudents,
      activeStudents,
      totalTeachers,
      totalCourses,
      totalBatches,
      totalPrograms,
      totalAssignments,
      totalSubmissions,
      upcomingClasses,
      openTickets,
      totalCertificates,
      paymentsAll,
      pendingBatchRequests,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'teacher' }),
      Course.countDocuments(),
      Batch.countDocuments(),
      Program.countDocuments(),
      Assignment.countDocuments(),
      Submission.countDocuments(),
      ClassSession.countDocuments({ isArchived: { $ne: true }, status: { $in: ['scheduled', 'live'] } }),
      SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
      Certificate.countDocuments(),
      Payment.find().select('amount paidAmount status'),
      StudentProfile.find({ batchApprovalStatus: 'pending' })
        .populate('user', 'name email')
        .populate('pendingBatch', 'name code')
        .limit(10),
    ]);

    const totalRevenue = paymentsAll.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
    const pendingFees = paymentsAll.reduce((sum, p) => sum + Math.max(0, (p.amount || 0) - (p.paidAmount || 0)), 0);

    const recentActivities = await ActivityLog.find()
      .populate('user', 'name email role avatar')
      .sort({ createdAt: -1 })
      .limit(10);

    // Monthly enrollment chart data (last 6 months)
    const enrollments = await Enrollment.find().select('enrolledAt course');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const enrollmentByMonth = {};
    enrollments.forEach((e) => {
      const d = new Date(e.enrolledAt);
      const key = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      enrollmentByMonth[key] = (enrollmentByMonth[key] || 0) + 1;
    });
    const enrollmentChart = Object.entries(enrollmentByMonth).map(([month, students]) => ({ month, students }));

    // Course enrollment stats
    const courses = await Course.find().select('title code').limit(8);
    const courseStats = await Promise.all(
      courses.map(async (c) => ({
        name: c.code,
        title: c.title,
        enrolled: await Enrollment.countDocuments({ course: c._id }),
      }))
    );

    // Submission status breakdown
    const submissionStatsRaw = await Submission.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const submissionStats = submissionStatsRaw.map((s) => ({ status: s._id, count: s.count }));

    // Attendance rate overall
    const attendanceDocs = await Attendance.find().select('records date');
    let presentCount = 0;
    let totalCount = 0;
    attendanceDocs.forEach((d) => {
      d.records.forEach((r) => {
        totalCount += 1;
        if (r.status === 'present' || r.status === 'late') presentCount += 1;
      });
    });
    const overallAttendance = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 100;

    res.json({
      stats: {
        totalStudents,
        activeStudents,
        totalTeachers,
        totalCourses,
        totalBatches,
        totalPrograms,
        totalAssignments,
        totalSubmissions,
        upcomingClasses,
        overallAttendance,
        totalRevenue,
        pendingFees,
        openTickets,
        totalCertificates,
        pendingBatchApprovals: pendingBatchRequests.length,
      },
      pendingBatchRequests,
      enrollmentChart,
      courseStats,
      submissionStats,
      recentActivities,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Payments
export const getPayments = async (req, res) => {
  try {
    const filter = req.user.role === 'student' ? { student: req.user._id } : {};
    if (req.query.status) filter.status = req.query.status;
    const payments = await Payment.find(filter)
      .populate('student', 'name email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .sort({ createdAt: -1 });
    res.json({ payments });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createPayment = async (req, res) => {
  try {
    const payment = await Payment.create({ ...req.body, recordedBy: req.user._id });
    res.status(201).json({ payment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updatePayment = async (req, res) => {
  try {
    const payment = await Payment.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!payment) return res.status(404).json({ message: 'Payment record not found.' });
    res.json({ payment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Certificates
export const getCertificates = async (req, res) => {
  try {
    const filter = req.user.role === 'student' ? { student: req.user._id } : {};
    const certificates = await Certificate.find(filter)
      .populate('student', 'name email')
      .populate('course', 'title code duration')
      .populate('issuedBy', 'name')
      .sort({ issuedAt: -1 });
    res.json({ certificates });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const issueCertificate = async (req, res) => {
  try {
    const { student, course, grade } = req.body;
    if (!student || !course) return res.status(400).json({ message: 'Student and course are required.' });
    const certificateNumber = `RZN-CERT-${Date.now().toString().slice(-6)}`;
    const certificate = await Certificate.findOneAndUpdate(
      { student, course },
      { student, course, grade: grade || 'A', certificateNumber, issuedBy: req.user._id, issuedAt: new Date() },
      { new: true, upsert: true }
    )
      .populate('student', 'name email')
      .populate('course', 'title code');
    res.status(201).json({ certificate });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Support Tickets
export const getSupportTickets = async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { user: req.user._id };
    const tickets = await SupportTicket.find(filter)
      .populate('user', 'name email role')
      .populate('replies.sender', 'name role')
      .sort({ createdAt: -1 });
    res.json({ tickets });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createSupportTicket = async (req, res) => {
  try {
    const { subject, category, priority, message } = req.body;
    if (!subject || !message) return res.status(400).json({ message: 'Subject and message are required.' });
    const ticket = await SupportTicket.create({
      user: req.user._id,
      subject,
      category: category || 'other',
      priority: priority || 'medium',
      message,
    });
    res.status(201).json({ ticket });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const replySupportTicket = async (req, res) => {
  try {
    const { message, status } = req.body;
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
    if (message) {
      ticket.replies.push({ sender: req.user._id, message });
    }
    if (status) ticket.status = status;
    await ticket.save();
    const populated = await SupportTicket.findById(ticket._id)
      .populate('user', 'name email role')
      .populate('replies.sender', 'name role');
    res.json({ ticket: populated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Platform Settings
export const getSettings = async (req, res) => {
  try {
    let settings = await PlatformSettings.findOne();
    if (!settings) settings = await PlatformSettings.create({});
    res.json({ settings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateSettings = async (req, res) => {
  try {
    let settings = await PlatformSettings.findOne();
    if (!settings) settings = new PlatformSettings();
    Object.assign(settings, req.body);
    await settings.save();
    res.json({ settings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Reports
export const getReports = async (req, res) => {
  try {
    const [batches, courses, enrollments, submissions, attendanceDocs, payments, certificates] = await Promise.all([
      Batch.find().populate('program', 'name').populate('teachers', 'name'),
      Course.find().select('title code category fee'),
      Enrollment.find().populate('student', 'name email').populate('course', 'title code'),
      Submission.find()
        .populate('student', 'name email')
        .populate('assignment', 'title maxMarks')
        .sort({ submittedAt: -1 }),
      Attendance.find().populate('batch', 'name'),
      Payment.find().select('amount paidAmount status'),
      Certificate.countDocuments(),
    ]);

    const batchPerformance = batches.map((b) => {
      const bAtt = attendanceDocs.filter((a) => String(a.batch?._id) === String(b._id));
      let p = 0;
      let t = 0;
      bAtt.forEach((a) =>
        a.records.forEach((r) => {
          t += 1;
          if (r.status === 'present' || r.status === 'late') p += 1;
        })
      );
      return {
        _id: b._id,
        batchName: b.name,
        code: b.code,
        program: b.program?.name || 'General',
        teachers: (b.teachers || []).map((tc) => tc.name).join(', ') || 'Unassigned',
        studentsCount: b.students.length,
        capacity: b.maxCapacity,
        attendanceRate: t > 0 ? Math.round((p / t) * 100) : 100,
      };
    });

    const courseStats = courses.map((c) => {
      const courseEnrolls = enrollments.filter((e) => String(e.course?._id) === String(c._id));
      const avgProgress = courseEnrolls.length
        ? Math.round(courseEnrolls.reduce((s, e) => s + (e.progressPercent || 0), 0) / courseEnrolls.length)
        : 0;
      return {
        _id: c._id,
        title: c.title,
        code: c.code,
        category: c.category || 'General',
        enrolledCount: courseEnrolls.length,
        avgProgress,
      };
    });

    const totalBilled = payments.reduce((s, p) => s + (p.amount || 0), 0);
    const totalCollected = payments.reduce((s, p) => s + (p.paidAmount || 0), 0);
    const pendingBalance = payments.reduce((s, p) => s + Math.max(0, (p.amount || 0) - (p.paidAmount || 0)), 0);

    let attPresent = 0;
    let attLate = 0;
    let attAbsent = 0;
    attendanceDocs.forEach((d) =>
      d.records.forEach((r) => {
        if (r.status === 'present') attPresent += 1;
        else if (r.status === 'late') attLate += 1;
        else attAbsent += 1;
      })
    );

    res.json({
      batchPerformance,
      courseStats,
      paymentSummary: {
        totalBilled,
        totalCollected,
        pendingBalance,
        totalTransactions: payments.length,
      },
      attendanceOverview: {
        present: attPresent,
        late: attLate,
        absent: attAbsent,
        totalRecords: attPresent + attLate + attAbsent,
      },
      recentSubmissions: submissions.slice(0, 15),
      totalEnrollments: enrollments.length,
      totalCourses: courses.length,
      totalSubmissions: submissions.length,
      totalCertificates: certificates,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
