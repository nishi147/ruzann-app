import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import StudentProfile from '../models/StudentProfile.js';
import TeacherProfile from '../models/TeacherProfile.js';
import Program from '../models/Program.js';
import Course from '../models/Course.js';
import Batch from '../models/Batch.js';
import Enrollment from '../models/Enrollment.js';
import ClassSession from '../models/ClassSession.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Attendance from '../models/Attendance.js';
import Notification from '../models/Notification.js';
import Payment from '../models/Payment.js';
import Certificate from '../models/Certificate.js';
import SupportTicket from '../models/SupportTicket.js';
import PlatformSettings from '../models/PlatformSettings.js';

dotenv.config();

const seed = async () => {
  await connectDB();
  console.log('Clearing existing database...');
  await Promise.all([
    User.deleteMany({}),
    StudentProfile.deleteMany({}),
    TeacherProfile.deleteMany({}),
    Program.deleteMany({}),
    Course.deleteMany({}),
    Batch.deleteMany({}),
    Enrollment.deleteMany({}),
    ClassSession.deleteMany({}),
    Assignment.deleteMany({}),
    Submission.deleteMany({}),
    Attendance.deleteMany({}),
    Notification.deleteMany({}),
    Payment.deleteMany({}),
    Certificate.deleteMany({}),
    SupportTicket.deleteMany({}),
    PlatformSettings.deleteMany({}),
  ]);

  await PlatformSettings.create({
    platformName: 'RUZANN',
    tagline: 'Next-Gen EdTech Learning Management System',
    contactEmail: 'hello@ruzann.com',
    contactPhone: '+91 98765 43210',
    allowStudentRegistration: true,
    allowTeacherRegistration: false,
  });

  // 1. Programs
  const [progFoundation, progSkill, progFuture] = await Program.create([
    {
      name: 'Class 6–8: Foundation',
      slug: 'class-6-8-foundation',
      gradeRange: 'Grades 6–8',
      description: 'Strong conceptual foundations in Mathematics, Science, Coding, and Analytical Thinking.',
      order: 1,
    },
    {
      name: 'Class 9–10: Skill Builder',
      slug: 'class-9-10-skill-builder',
      gradeRange: 'Grades 9–10',
      description: 'Board readiness, applied STEM projects, and problem-solving mastery.',
      order: 2,
    },
    {
      name: 'Class 11–12: Future Ready',
      slug: 'class-11-12-future-ready',
      gradeRange: 'Grades 11–12',
      description: 'Advanced university-prep tracks in Computer Science, Physics, and Quantitative Methods.',
      order: 3,
    },
  ]);

  // 2. Demo Accounts (Development Only)
  const admin = await User.create({
    name: 'Admin',
    email: 'admin@ruzann.com',
    password: 'Password@123',
    role: 'admin',
    phone: '+91 98000 00001',
  });

  const teacher1 = await User.create({
    name: 'Dr. Priya Nair',
    email: 'teacher@ruzann.com',
    password: 'Password@123',
    role: 'teacher',
    phone: '+91 98000 00002',
  });

  const teacher2 = await User.create({
    name: 'Rohan Kulkarni',
    email: 'rohan.teacher@ruzann.com',
    password: 'Password@123',
    role: 'teacher',
    phone: '+91 98000 00003',
  });

  await TeacherProfile.create([
    {
      user: teacher1._id,
      employeeId: 'RZN-TCH-101',
      specialization: 'Mathematics & Logical Reasoning',
      qualification: 'Ph.D. Applied Mathematics',
      experienceYears: 9,
      bio: 'Passionate about making abstract math intuitive through visual problem-solving.',
    },
    {
      user: teacher2._id,
      employeeId: 'RZN-TCH-102',
      specialization: 'Computer Science & Python',
      qualification: 'M.Tech Computer Science',
      experienceYears: 6,
      bio: 'Former software architect mentoring young builders in algorithms and web engineering.',
    },
  ]);

  const student1 = await User.create({
    name: 'Ananya Sharma',
    email: 'student@ruzann.com',
    password: 'Password@123',
    role: 'student',
    phone: '+91 98000 10001',
  });

  const student2 = await User.create({
    name: 'Kabir Verma',
    email: 'kabir.student@ruzann.com',
    password: 'Password@123',
    role: 'student',
    phone: '+91 98000 10002',
  });

  const student3 = await User.create({
    name: 'Zoya Khan',
    email: 'zoya.student@ruzann.com',
    password: 'Password@123',
    role: 'student',
    phone: '+91 98000 10003',
  });

  // 3. Courses
  const courseMath = await Course.create({
    title: 'Algebra & Problem Solving Mastery',
    code: 'MTH-201',
    description: 'Master linear equations, quadratics, functions, and Olympiad-grade problem solving.',
    category: 'Mathematics',
    program: progSkill._id,
    duration: '16 Weeks',
    fee: 14999,
    assignedTeachers: [teacher1._id],
    modules: [
      {
        title: 'Module 1: Linear Systems & Inequalities',
        description: 'Foundations of multi-variable equations and graphing.',
        order: 1,
        lessons: [
          { title: 'Introduction to Linear Models', type: 'reading', durationMinutes: 25, contentText: 'Linear models represent constant rates of change across two variables.' },
          { title: 'Solving Systems Graphically', type: 'reading', durationMinutes: 40, contentText: 'Graphing simultaneous equations reveals intersections, parallel lines, and coincident solutions.' },
        ],
      },
      {
        title: 'Module 2: Quadratic Functions',
        description: 'Factoring, completing the square, and parabolic trajectories.',
        order: 2,
        lessons: [
          { title: 'Vertex Form & Transformations', type: 'reading', durationMinutes: 30, contentText: 'Explore how h and k shift the parabola on the coordinate plane.' },
          { title: 'Discriminant & Roots', type: 'quiz', durationMinutes: 20, contentText: 'Practice identifying real vs complex roots.' },
        ],
      },
    ],
    materials: [
      {
        title: 'Quadratic Equations Formula Sheet',
        description: 'Quick-reference summary of identities and graphing rules.',
        fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        fileType: 'pdf',
        uploadedBy: teacher1._id,
      },
    ],
  });

  const courseCS = await Course.create({
    title: 'Full-Stack Web & Python Foundations',
    code: 'CSC-301',
    description: 'Build interactive web applications and master Python data structures from scratch.',
    category: 'Computer Science',
    program: progFuture._id,
    duration: '20 Weeks',
    fee: 19999,
    assignedTeachers: [teacher2._id],
    modules: [
      {
        title: 'Module 1: Python Core & Algorithms',
        description: 'Control flow, functions, recursion, and time complexity.',
        order: 1,
        lessons: [
          { title: 'Lists, Dicts & Sets Deep Dive', type: 'reading', durationMinutes: 35, contentText: 'Understanding hash maps and dynamic arrays in Python.' },
          { title: 'Recursion & Backtracking', type: 'reading', durationMinutes: 45, contentText: 'Breaking problems into base cases and recursive subproblems.' },
        ],
      },
    ],
    materials: [
      {
        title: 'Python Data Structures Cheat Sheet',
        description: 'Big-O complexity reference for common operations.',
        fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        fileType: 'pdf',
        uploadedBy: teacher2._id,
      },
    ],
  });

  // 4. Batches
  const batchAlpha = await Batch.create({
    name: 'Skill Builder Alpha 2026',
    code: 'SB-ALPHA-26',
    program: progSkill._id,
    courses: [courseMath._id, courseCS._id],
    teachers: [teacher1._id, teacher2._id],
    students: [student1._id, student2._id, student3._id],
    startDate: new Date(Date.now() - 30 * 86400000),
    endDate: new Date(Date.now() + 120 * 86400000),
    maxCapacity: 35,
    scheduleSummary: 'Mon / Wed / Fri • 5:00 PM – 6:30 PM',
    status: 'active',
  });

  await StudentProfile.create([
    {
      user: student1._id,
      studentId: 'RZN-STU-1001',
      program: progSkill._id,
      batch: batchAlpha._id,
      guardianName: 'Rajesh Sharma',
      guardianPhone: '+91 98111 22334',
      address: 'Bengaluru, Karnataka',
    },
    {
      user: student2._id,
      studentId: 'RZN-STU-1002',
      program: progSkill._id,
      batch: batchAlpha._id,
      guardianName: 'Meera Verma',
      guardianPhone: '+91 98111 22335',
    },
    {
      user: student3._id,
      studentId: 'RZN-STU-1003',
      program: progSkill._id,
      batch: batchAlpha._id,
      guardianName: 'Imran Khan',
      guardianPhone: '+91 98111 22336',
    },
  ]);

  // 5. Enrollments
  for (const stu of [student1, student2, student3]) {
    await Enrollment.create({
      student: stu._id,
      course: courseMath._id,
      batch: batchAlpha._id,
      progressPercent: stu._id.equals(student1._id) ? 50 : 25,
      completedLessons: stu._id.equals(student1._id) ? [courseMath.modules[0].lessons[0]._id] : [],
    });
    await Enrollment.create({
      student: stu._id,
      course: courseCS._id,
      batch: batchAlpha._id,
      progressPercent: 100,
      status: 'completed',
    });
  }

  // 6. Classes
  const today = new Date();
  const tomorrow = new Date(Date.now() + 86400000);
  const yesterday = new Date(Date.now() - 86400000);

  const [pastClass, todayClass, nextClass] = await ClassSession.create([
    {
      title: 'Quadratic Roots & Graphs',
      subject: 'Mathematics',
      description: 'Interactive walkthrough of parabola transformations.',
      course: courseMath._id,
      batch: batchAlpha._id,
      teacher: teacher1._id,
      date: yesterday,
      startTime: '17:00',
      endTime: '18:15',
      scheduledDuration: 75,
      status: 'completed',
    },
    {
      title: 'Linear Inequalities Live Workshop',
      subject: 'Mathematics',
      description: 'Solving word problems and graphing feasible regions.',
      course: courseMath._id,
      batch: batchAlpha._id,
      teacher: teacher1._id,
      date: today,
      startTime: '17:30',
      endTime: '18:45',
      scheduledDuration: 75,
      status: 'scheduled',
    },
    {
      title: 'Python Algorithms Sprint',
      subject: 'Computer Science',
      description: 'Hands-on recursion and dynamic programming basics.',
      course: courseCS._id,
      batch: batchAlpha._id,
      teacher: teacher2._id,
      date: tomorrow,
      startTime: '18:00',
      endTime: '19:30',
      scheduledDuration: 90,
      status: 'scheduled',
    },
  ]);

  // 7. Attendance
  await Attendance.create({
    classSession: pastClass._id,
    batch: batchAlpha._id,
    course: courseMath._id,
    date: yesterday,
    markedBy: teacher1._id,
    records: [
      { student: student1._id, status: 'present', remarks: 'Active participation' },
      { student: student2._id, status: 'present', remarks: '' },
      { student: student3._id, status: 'absent', remarks: 'Informed leave' },
    ],
  });

  // 8. Assignments & Submissions
  const [assign1, assign2] = await Assignment.create([
    {
      title: 'Quadratic Equations Problem Set #1',
      description: 'Solve 10 structured problems on vertex form, discriminant, and real-world projectile motion.',
      instructions: 'Upload a single PDF with clear step-by-step derivations.',
      course: courseMath._id,
      batch: batchAlpha._id,
      teacher: teacher1._id,
      deadline: new Date(Date.now() + 5 * 86400000),
      allowLateSubmission: true,
      maxMarks: 100,
    },
    {
      title: 'Python Recursion Mini-Project',
      description: 'Implement a maze solver and Fibonacci memoization benchmark in Python.',
      instructions: 'Submit your .py files inside a ZIP archive along with a short README.',
      course: courseCS._id,
      batch: batchAlpha._id,
      teacher: teacher2._id,
      deadline: new Date(Date.now() + 2 * 86400000),
      allowLateSubmission: false,
      maxMarks: 50,
    },
  ]);

  await Submission.create({
    assignment: assign2._id,
    student: student1._id,
    batch: batchAlpha._id,
    notes: 'Implemented both BFS and recursive backtracking with memoization.',
    status: 'Evaluated',
    marks: 47,
    feedback: 'Clean code and great complexity analysis! Minor edge case in empty grid handling.',
    evaluatedBy: teacher2._id,
    evaluatedAt: new Date(),
  });

  // 9. Notifications
  await Notification.create([
    {
      title: 'Welcome to RUZANN Spring Term 2026',
      message: 'All batch timetables and course modules are now live. Check your upcoming classes.',
      type: 'announcement',
      targetType: 'all',
      createdBy: admin._id,
    },
    {
      title: 'New Assignment: Quadratic Equations Problem Set #1',
      message: 'Dr. Priya Nair posted a new Mathematics assignment due in 5 days.',
      type: 'assignment',
      targetType: 'batch',
      targetBatch: batchAlpha._id,
      createdBy: teacher1._id,
    },
  ]);

  // 10. Payments
  await Payment.create([
    {
      student: student1._id,
      course: courseMath._id,
      batch: batchAlpha._id,
      amount: 14999,
      paidAmount: 14999,
      status: 'paid',
      transactionRef: 'TXN-RZN-99412',
      paidAt: new Date(Date.now() - 20 * 86400000),
      recordedBy: admin._id,
    },
    {
      student: student2._id,
      course: courseCS._id,
      batch: batchAlpha._id,
      amount: 19999,
      paidAmount: 10000,
      status: 'partial',
      transactionRef: 'TXN-RZN-99480',
      dueDate: new Date(Date.now() + 10 * 86400000),
      recordedBy: admin._id,
    },
  ]);

  // 11. Certificate
  await Certificate.create({
    student: student1._id,
    course: courseCS._id,
    certificateNumber: 'RZN-CERT-202601',
    grade: 'A+',
    issuedBy: admin._id,
  });

  // 12. Support Ticket
  await SupportTicket.create({
    user: student1._id,
    subject: 'Clarification on Mathematics Doubt Session',
    category: 'academic',
    priority: 'medium',
    message: 'Could we have an extra 20-minute Q&A before Friday’s quiz?',
    status: 'in_progress',
    replies: [
      {
        sender: admin._id,
        message: 'We have shared your request with Dr. Priya Nair. She will host a quick Q&A after today’s class.',
      },
    ],
  });

  console.log('RUZANN Seed Completed!');
  console.log('--- Development Demo Accounts ---');
  console.log('Super Admin: admin@ruzann.com / Password@123');
  console.log('Teacher:     teacher@ruzann.com / Password@123');
  console.log('Student:     student@ruzann.com / Password@123');
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seed Error:', err);
  process.exit(1);
});
