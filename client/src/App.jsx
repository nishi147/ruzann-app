import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import { ProtectedRoute } from './components/ProtectedRoute';

import { PublicLayout } from './components/layouts/PublicLayout';
import { StudentLayout } from './components/layouts/StudentLayout';
import { TeacherLayout } from './components/layouts/TeacherLayout';
import { AdminLayout } from './components/layouts/AdminLayout';

import { HomePage } from './pages/public/HomePage';
import { ProgramsPage } from './pages/public/ProgramsPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { LegalPage } from './pages/public/LegalPage';
import { GuestExplorePage } from './pages/public/GuestExplorePage';

import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';

import { StudentDashboard } from './pages/student/StudentDashboard';
import { StudentClasses } from './pages/student/StudentClasses';
import { StudentAssignments } from './pages/student/StudentAssignments';
import { StudentCourses } from './pages/student/StudentCourses';
import { StudentTimetable } from './pages/student/StudentTimetable';
import { StudentAttendance } from './pages/student/StudentAttendance';
import { StudentNotifications } from './pages/student/StudentNotifications';
import { StudentProfile } from './pages/student/StudentProfile';
import { StudentCertificates } from './pages/student/StudentCertificates';
import { StudentSupport } from './pages/student/StudentSupport';
import { StudentMaterials } from './pages/student/StudentMaterials';

import { TeacherDashboard } from './pages/teacher/TeacherDashboard';
import { TeacherBatches } from './pages/teacher/TeacherBatches';
import { TeacherClasses } from './pages/teacher/TeacherClasses';
import { TeacherAssignments } from './pages/teacher/TeacherAssignments';
import { TeacherSubmissions } from './pages/teacher/TeacherSubmissions';
import { TeacherAttendance } from './pages/teacher/TeacherAttendance';
import { TeacherMaterials } from './pages/teacher/TeacherMaterials';
import { TeacherAnnouncements } from './pages/teacher/TeacherAnnouncements';
import { TeacherPerformance } from './pages/teacher/TeacherPerformance';
import { TeacherProfile } from './pages/teacher/TeacherProfile';
import { TeacherClassPerformance } from './pages/teacher/TeacherClassPerformance';
import { TeacherCalendar } from './pages/teacher/TeacherCalendar';

const LiveClassroomPage = lazy(() =>
  import('./pages/classroom/LiveClassroomPage').then((m) => ({ default: m.LiveClassroomPage }))
);

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminStudents } from './pages/admin/AdminStudents';
import { AdminTeachers } from './pages/admin/AdminTeachers';
import { AdminCourses } from './pages/admin/AdminCourses';
import { AdminPrograms } from './pages/admin/AdminPrograms';
import { AdminBatches } from './pages/admin/AdminBatches';
import { AdminClasses } from './pages/admin/AdminClasses';
import { AdminClassMonitoring } from './pages/admin/AdminClassMonitoring';
import { AdminPenalties } from './pages/admin/AdminPenalties';
import { AdminAssignments } from './pages/admin/AdminAssignments';
import { AdminPayments } from './pages/admin/AdminPayments';
import { AdminCertificates } from './pages/admin/AdminCertificates';
import { AdminReports } from './pages/admin/AdminReports';
import { AdminNotifications } from './pages/admin/AdminNotifications';
import { AdminSettings } from './pages/admin/AdminSettings';
import { AdminWhatsApp } from './pages/admin/AdminWhatsApp';
import { AdminCalendar } from './pages/admin/AdminCalendar';
import { AdminMaterials } from './pages/admin/AdminMaterials';
import { AdminMore } from './pages/admin/AdminMore';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/programs" element={<ProgramsPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/explore" element={<GuestExplorePage />} />
                  <Route path="/privacy" element={<LegalPage type="privacy" />} />
                  <Route path="/terms" element={<LegalPage type="terms" />} />
                </Route>

                {/* Auth Routes */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* Student Panel */}
                <Route
                  path="/student"
                  element={
                    <ProtectedRoute allowedRoles={['student']}>
                      <StudentLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<StudentDashboard />} />
                  <Route path="classes" element={<StudentClasses />} />
                  <Route path="assignments" element={<StudentAssignments />} />
                  <Route path="courses" element={<StudentCourses />} />
                  <Route path="materials" element={<StudentMaterials />} />
                  <Route path="timetable" element={<StudentTimetable />} />
                  <Route path="attendance" element={<StudentAttendance />} />
                  <Route path="notifications" element={<StudentNotifications />} />
                  <Route path="profile" element={<StudentProfile />} />
                  <Route path="certificates" element={<StudentCertificates />} />
                  <Route path="support" element={<StudentSupport />} />
                </Route>

                {/* Teacher Panel */}
                <Route
                  path="/teacher"
                  element={
                    <ProtectedRoute allowedRoles={['teacher']}>
                      <TeacherLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<TeacherDashboard />} />
                  <Route path="batches" element={<TeacherBatches />} />
                  <Route path="classes" element={<TeacherClasses />} />
                  <Route path="calendar" element={<TeacherCalendar />} />
                  <Route path="assignments" element={<TeacherAssignments />} />
                  <Route path="submissions" element={<TeacherSubmissions />} />
                  <Route path="attendance" element={<TeacherAttendance />} />
                  <Route path="materials" element={<TeacherMaterials />} />
                  <Route path="announcements" element={<TeacherAnnouncements />} />
                  <Route path="notifications" element={<TeacherAnnouncements />} />
                  <Route path="students" element={<TeacherBatches />} />
                  <Route path="profile" element={<TeacherProfile />} />
                  <Route path="performance" element={<TeacherPerformance />} />
                  <Route path="class-performance" element={<TeacherClassPerformance />} />
                </Route>

                {/* Integrated LiveKit Classroom */}
                <Route
                  path="/classroom/:classId"
                  element={
                    <ProtectedRoute allowedRoles={['student', 'teacher', 'admin']}>
                      <Suspense fallback={<div className="min-h-screen bg-slate-950 text-white flex items-center justify-center text-sm">Loading Classroom...</div>}>
                        <LiveClassroomPage />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />

                {/* Super Admin Panel */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="students" element={<AdminStudents />} />
                  <Route path="teachers" element={<AdminTeachers />} />
                  <Route path="courses" element={<AdminCourses />} />
                  <Route path="programs" element={<AdminPrograms />} />
                  <Route path="batches" element={<AdminBatches />} />
                  <Route path="classes" element={<AdminClasses />} />
                  <Route path="calendar" element={<AdminCalendar />} />
                  <Route path="materials" element={<AdminMaterials />} />
                  <Route path="monitoring" element={<AdminClassMonitoring />} />
                  <Route path="penalties" element={<AdminPenalties />} />
                  <Route path="assignments" element={<AdminAssignments />} />
                  <Route path="payments" element={<AdminPayments />} />
                  <Route path="certificates" element={<AdminCertificates />} />
                  <Route path="reports" element={<AdminReports />} />
                  <Route path="notifications" element={<AdminNotifications />} />
                  <Route path="whatsapp" element={<AdminWhatsApp />} />
                  <Route path="settings" element={<AdminSettings />} />
                  <Route path="more" element={<AdminMore />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
