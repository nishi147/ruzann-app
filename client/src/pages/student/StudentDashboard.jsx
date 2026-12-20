import { useEffect, useState } from 'react';
import {
  Video,
  FileText,
  BookOpen,
  Calendar,
  BarChart2,
  Award,
  Megaphone,
  LayoutGrid,
  Layers,
  ClipboardList,
  CheckSquare,
  Download,
  RefreshCw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { LoadingSkeleton, DashboardCard, StatusBadge } from '../../components/ui';
import {
  StudentGreeting,
  LearningCarousel,
  AcademicShortcutGrid,
  ProgressCard,
  UpcomingClassRow,
  UpcomingClassCard,
  MobileAssignmentCard,
  AnnouncementCard,
  AttendanceCard,
} from '../../components/mobile';

export const StudentDashboard = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);

  const fetchDashboard = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await api.get('/students/me/dashboard');
      setData(res.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) return <LoadingSkeleton rows={6} />;

  const stats = data?.stats || {};
  const firstName = user?.name?.split(' ')[0] || 'Student';
  const studentProfile = data?.profile || profile;
  const programName = studentProfile?.program?.name;
  const batchName = studentProfile?.batch?.name;
  const semesterText = studentProfile?.semester ? `Semester ${studentProfile.semester}` : null;

  const batchLabel = [programName, semesterText || batchName].filter(Boolean).join(' • ') || 'RUZANN Student';
  const batches = studentProfile?.batches?.length
    ? studentProfile.batches.map((b) => ({ id: b._id, label: b.name }))
    : [{ id: studentProfile?.batch?._id || 'default', label: batchLabel }];
  const activeBatch = selectedBatch || batches[0];

  const unreadAnnouncements = (data?.recentAnnouncements || []).filter((n) => !n.read).length;

  const shortcutItems = [
    {
      icon: BookOpen,
      label: 'My Classes',
      onClick: () => navigate('/student/classes'),
      bgClass: 'bg-[#F3F0FF] dark:bg-indigo-950/60',
      iconClass: 'text-[#583BFF] dark:text-indigo-400',
    },
    {
      icon: ClipboardList,
      label: 'Assignments',
      badge: stats.pendingAssignments || 0,
      onClick: () => navigate('/student/assignments'),
      bgClass: 'bg-[#FFF4E5] dark:bg-amber-950/50',
      iconClass: 'text-[#D97706] dark:text-amber-400',
    },
    {
      icon: Layers,
      label: 'Courses',
      onClick: () => navigate('/student/courses'),
      bgClass: 'bg-[#F3F0FF] dark:bg-indigo-950/60',
      iconClass: 'text-[#583BFF] dark:text-indigo-400',
    },
    {
      icon: Calendar,
      label: 'Timetable',
      onClick: () => navigate('/student/timetable'),
      bgClass: 'bg-[#ECFDF5] dark:bg-emerald-950/50',
      iconClass: 'text-[#059669] dark:text-emerald-400',
    },
    {
      icon: BarChart2,
      label: 'Attendance',
      onClick: () => navigate('/student/attendance'),
      bgClass: 'bg-[#F3F0FF] dark:bg-indigo-950/60',
      iconClass: 'text-[#583BFF] dark:text-indigo-400',
    },
    {
      icon: Award,
      label: 'Certificates',
      onClick: () => navigate('/student/certificates'),
      bgClass: 'bg-[#F3F0FF] dark:bg-indigo-950/60',
      iconClass: 'text-[#583BFF] dark:text-indigo-400',
    },
    {
      icon: Megaphone,
      label: 'Announcements',
      badge: unreadAnnouncements,
      onClick: () => navigate('/student/notifications'),
      bgClass: 'bg-[#FFF4E5] dark:bg-amber-950/50',
      iconClass: 'text-[#D97706] dark:text-amber-400',
    },
    {
      icon: BookOpen,
      label: 'Materials',
      onClick: () => navigate('/student/materials'),
      bgClass: 'bg-[#F3F0FF] dark:bg-indigo-950/60',
      iconClass: 'text-[#583BFF] dark:text-indigo-400',
    },
  ];

  /* ───── DESKTOP VIEW (preserved & polished) ───── */
  const DesktopView = () => (
    <div className="hidden lg:block space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-[#583BFF] via-indigo-600 to-purple-600 text-white p-6 sm:p-7 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center font-display font-bold text-2xl overflow-hidden shrink-0">
            {user?.avatar ? <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" /> : user?.name?.charAt(0)}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-100">
              {studentProfile?.studentId || 'Student'} • {batchLabel}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold mt-0.5">
              Welcome back, {firstName}!
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-4 bg-white/15 backdrop-blur-xs rounded-2xl px-4 py-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-indigo-100 font-semibold">Course Progress</p>
            <p className="font-display text-xl font-extrabold">{stats.courseProgress || 0}%</p>
          </div>
          <div className="h-8 w-px bg-white/20" />
          <div>
            <p className="text-[11px] uppercase tracking-wider text-indigo-100 font-semibold">Attendance</p>
            <p className="font-display text-xl font-extrabold">{stats.attendancePercentage ?? 100}%</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-5 shadow-sm">
          <BookOpen className="w-6 h-6 text-[#583BFF] mb-2" />
          <p className="text-2xl font-display font-extrabold text-[#101828] dark:text-white">{stats.totalCourses || 0}</p>
          <p className="text-xs text-slate-500 mt-0.5">Enrolled Courses</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-5 shadow-sm">
          <Video className="w-6 h-6 text-violet-500 mb-2" />
          <p className="text-2xl font-display font-extrabold text-[#101828] dark:text-white">{stats.activeClasses || 0}</p>
          <p className="text-xs text-slate-500 mt-0.5">Active Classes</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-5 shadow-sm">
          <FileText className="w-6 h-6 text-amber-500 mb-2" />
          <p className="text-2xl font-display font-extrabold text-[#101828] dark:text-white">{stats.pendingAssignments || 0}</p>
          <p className="text-xs text-slate-500 mt-0.5">Pending Tasks</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-5 shadow-sm">
          <CheckSquare className="w-6 h-6 text-emerald-500 mb-2" />
          <p className="text-2xl font-display font-extrabold text-[#101828] dark:text-white">{stats.completedAssignments || 0}</p>
          <p className="text-xs text-slate-500 mt-0.5">Completed Tasks</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DashboardCard
          title="Upcoming Classes"
          action={<button onClick={() => navigate('/student/classes')} className="text-xs font-semibold text-[#583BFF] hover:underline">View All</button>}
        >
          <div className="space-y-3">
            {(data?.upcomingClasses || []).length === 0 ? (
              <p className="text-xs text-slate-500">No upcoming classes scheduled.</p>
            ) : (
              data.upcomingClasses.map((cl) => <UpcomingClassCard key={cl._id} session={cl} />)
            )}
          </div>
        </DashboardCard>

        <DashboardCard
          title="Upcoming Deadlines"
          action={<button onClick={() => navigate('/student/assignments')} className="text-xs font-semibold text-[#583BFF] hover:underline">Open Tasks</button>}
        >
          <div className="space-y-3">
            {(data?.upcomingDeadlines || []).length === 0 ? (
              <p className="text-xs text-slate-500">You are all caught up!</p>
            ) : (
              data.upcomingDeadlines.map((a) => (
                <div key={a._id} onClick={() => navigate('/student/assignments')} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-100 transition">
                  <div>
                    <p className="text-sm font-bold text-[#101828] dark:text-white">{a.title}</p>
                    <p className="text-xs text-slate-500">Due {new Date(a.deadline).toLocaleDateString()} • {a.course?.title}</p>
                  </div>
                  <StatusBadge status={a.submissionStatus} />
                </div>
              ))
            )}
          </div>
        </DashboardCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DashboardCard title="Recent Announcements">
          <div className="space-y-3">
            {(data?.recentAnnouncements || []).map((n) => (
              <div key={n._id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                <p className="text-sm font-bold">{n.title}</p>
                <p className="text-xs text-slate-500 mt-1">{n.message}</p>
              </div>
            ))}
          </div>
        </DashboardCard>
        <DashboardCard
          title="Study Materials"
          action={<button onClick={() => navigate('/student/materials')} className="text-xs font-semibold text-[#583BFF] hover:underline">View All</button>}
        >
          <div className="space-y-3">
            {(data?.recentMaterials || []).length === 0 ? (
              <p className="text-xs text-slate-500">No published study materials yet.</p>
            ) : (
              data.recentMaterials.map((m) => (
                <div key={m._id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{m.title}</p>
                    <p className="text-xs text-slate-500 truncate">{m.courseTitle} {m.subject ? `• ${m.subject}` : ''}</p>
                  </div>
                  <button
                    onClick={() => navigate('/student/materials')}
                    className="px-3 py-1.5 rounded-xl bg-[#F6F4FF] text-[#583BFF] text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" /> Open
                  </button>
                </div>
              ))
            )}
          </div>
        </DashboardCard>
      </div>
    </div>
  );

  /* ───── MOBILE VIEW (Matches Reference Image) ───── */
  const MobileView = () => (
    <div className="lg:hidden space-y-5 pb-2">
      {/* B. Personalized Greeting + Batch Selector */}
      <div className="flex items-start justify-between gap-2">
        <StudentGreeting
          firstName={firstName}
          batches={batches}
          selectedBatch={activeBatch}
          onSelectBatch={setSelectedBatch}
        />
        <button
          onClick={() => fetchDashboard(true)}
          aria-label="Refresh dashboard"
          className="p-2 rounded-full text-slate-400 hover:text-[#583BFF] active:scale-95 transition"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#583BFF]' : ''}`} />
        </button>
      </div>

      {/* C. Featured Learning Carousel */}
      <LearningCarousel />

      {/* D. Academic Quick Access Grid (8 shortcuts, 4x2) */}
      <AcademicShortcutGrid items={shortcutItems} />

      {/* E. Your Progress Card */}
      <ProgressCard
        percentage={stats.courseProgress || 0}
        onClick={() => navigate('/student/courses')}
      />

      {/* F. Upcoming Class */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-[15px] text-[#101828] dark:text-white">
            Upcoming Class
          </h3>
          <button
            onClick={() => navigate('/student/classes')}
            className="text-xs font-semibold text-[#583BFF]"
          >
            View All
          </button>
        </div>

        {(data?.upcomingClasses || []).length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC]/70 dark:border-slate-800 p-4 text-xs text-slate-500 text-center">
            No upcoming classes scheduled right now.
          </div>
        ) : (
          <div className="space-y-2.5">
            {data.upcomingClasses.slice(0, 2).map((cl) => (
              <UpcomingClassRow
                key={cl._id}
                session={cl}
                onOpen={() => navigate('/student/classes')}
              />
            ))}
          </div>
        )}
      </section>

      {/* G. Recent Assignments */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-[15px] text-[#101828] dark:text-white">
            Recent Assignments
          </h3>
          <button
            onClick={() => navigate('/student/assignments')}
            className="text-xs font-semibold text-[#583BFF]"
          >
            View All
          </button>
        </div>

        {(data?.upcomingDeadlines || []).length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC]/70 dark:border-slate-800 p-4 text-xs text-slate-500 text-center">
            You're all caught up on assignments!
          </div>
        ) : (
          <div className="space-y-2.5">
            {data.upcomingDeadlines.slice(0, 3).map((a) => (
              <MobileAssignmentCard
                key={a._id}
                assignment={a}
                status={a.submissionStatus}
                onOpen={() => navigate('/student/assignments')}
              />
            ))}
          </div>
        )}
      </section>

      {/* H. Additional Sections: Attendance Summary & Announcements */}
      <AttendanceCard
        batchName={batchLabel}
        percentage={stats.attendancePercentage ?? 100}
        attended={stats.attendedClasses}
        total={stats.totalClasses}
      />

      {(data?.recentAnnouncements || []).length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-[15px] text-[#101828] dark:text-white">
              Recent Announcements
            </h3>
            <button
              onClick={() => navigate('/student/notifications')}
              className="text-xs font-semibold text-[#583BFF]"
            >
              View All
            </button>
          </div>
          <div className="space-y-2.5">
            {data.recentAnnouncements.slice(0, 3).map((n) => (
              <AnnouncementCard
                key={n._id}
                announcement={n}
                onOpen={() => navigate('/student/notifications')}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );

  return (
    <>
      <DesktopView />
      <MobileView />
    </>
  );
};
