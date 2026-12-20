import { useEffect, useState } from 'react';
import { Users, Grid3X3, BookOpen, ClipboardCheck, ChevronRight, Clock, ShieldAlert, CalendarDays } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { DashboardCard, StatCard, ClassCard, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { UpcomingClassCard } from '../../components/mobile';

export const TeacherDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [perf, setPerf] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/teachers/me/dashboard'),
      api.get('/class-monitoring/teacher').catch(() => ({ data: null })),
    ])
      .then(([dRes, pRes]) => {
        setData(dRes.data);
        setPerf(pRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton rows={5} />;

  const stats = data?.stats || {};
  const firstName = user?.name?.split(' ')[0] || 'Teacher';

  const statItems = [
    { icon: Users, label: 'Students', value: stats.totalStudents || 0, color: 'text-[#583BFF] bg-[#F6F4FF]' },
    { icon: Grid3X3, label: 'Batches', value: stats.totalBatches || 0, color: 'text-violet-600 bg-violet-50' },
    { icon: BookOpen, label: 'Courses', value: stats.totalCourses || 0, color: 'text-emerald-600 bg-emerald-50' },
    { icon: ClipboardCheck, label: 'Pending Evals', value: stats.pendingEvaluations || 0, color: 'text-amber-600 bg-amber-50' },
  ];

  return (
    <div className="space-y-5">
      {/* Mobile */}
      <div className="lg:hidden space-y-5">
        {/* Greeting */}
        <div>
          <h2 className="font-display font-extrabold text-2xl text-[#101828] dark:text-white">Hi, {firstName} 👋</h2>
          <p className="text-sm text-slate-500 mt-0.5">Here's what's happening today</p>
        </div>

        {/* Stats 2×2 grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {statItems.map((s) => (
            <div key={s.label} className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-4">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2 ${s.color}`}>
                <s.icon className="w-4 h-4" />
              </div>
              <p className="font-display font-extrabold text-2xl text-[#101828] dark:text-white">{s.value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Today's Classes Quick Access */}
        <section className="rounded-2xl bg-gradient-to-r from-[#583BFF] to-indigo-600 p-4 text-white flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-white/80 font-semibold">Today&apos;s Classes</p>
            <p className="font-display font-bold text-base mt-0.5">
              {(data?.upcomingClasses || []).filter((c) => new Date(c.date).toDateString() === new Date().toDateString()).length} scheduled today
            </p>
          </div>
          <button
            onClick={() => navigate('/teacher/calendar')}
            className="px-3.5 py-2 rounded-xl bg-white text-[#583BFF] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <CalendarDays className="w-3.5 h-3.5" /> Open Calendar
          </button>
        </section>

        {/* Upcoming Classes - horizontal scroll */}
        {(data?.upcomingClasses || []).length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white">Upcoming Classes</h3>
              <button onClick={() => navigate('/teacher/classes')} className="text-xs text-[#583BFF] font-semibold">Manage</button>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
              {data.upcomingClasses.map((cl) => (
                <div key={cl._id} className="flex-shrink-0 w-64">
                  <UpcomingClassCard session={cl} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Pending Evaluations */}
        {stats.pendingEvaluations > 0 && (
          <button
            onClick={() => navigate('/teacher/submissions')}
            className="w-full rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex items-center justify-between"
          >
            <div className="text-left">
              <p className="font-display font-bold text-sm text-amber-900 dark:text-amber-200">
                {stats.pendingEvaluations} submission{stats.pendingEvaluations !== 1 ? 's' : ''} to evaluate
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">Tap to review and grade</p>
            </div>
            <ChevronRight className="w-5 h-5 text-amber-600" />
          </button>
        )}

        {/* Recent Submissions */}
        {(data?.recentSubmissions || []).length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white">Recent Submissions</h3>
              <button onClick={() => navigate('/teacher/submissions')} className="text-xs text-[#583BFF] font-semibold">Evaluate</button>
            </div>
            <div className="space-y-2">
              {data.recentSubmissions.slice(0, 5).map((sub) => (
                <div key={sub._id} className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#101828] dark:text-white">{sub.student?.name}</p>
                    <p className="text-xs text-slate-500">{sub.assignment?.title}</p>
                  </div>
                  <StatusBadge status={sub.status} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* My Class Performance Mobile Summary */}
        <section
          onClick={() => navigate('/teacher/class-performance')}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-4 space-y-2.5 cursor-pointer active:scale-[0.99] transition"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#583BFF]" /> My Class Performance
            </h3>
            <span className="text-xs font-semibold text-[#583BFF]">View Report →</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2 rounded-xl bg-[#F6F4FF] dark:bg-indigo-950/40">
              <p className="font-bold text-base text-[#583BFF]">{perf?.summary?.averageCompletion ?? 100}%</p>
              <p className="text-[10px] text-slate-500">Completion</p>
            </div>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30">
              <p className="font-bold text-base text-amber-600">{perf?.summary?.classesWithShortfall || 0}</p>
              <p className="text-[10px] text-slate-500">Shortfalls</p>
            </div>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
              <p className="font-bold text-base text-emerald-600">{perf?.summary?.completedOnTime || 0}</p>
              <p className="text-[10px] text-slate-500">On Time</p>
            </div>
          </div>
        </section>

        {/* Quick links */}
        <section>
          <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white mb-3 uppercase text-xs tracking-wider text-slate-500">Quick Access</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Batches', to: '/teacher/batches', color: 'bg-violet-50 text-violet-700 border-violet-200' },
              { label: 'Calendar', to: '/teacher/calendar', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
              { label: 'Assignments', to: '/teacher/assignments', color: 'bg-amber-50 text-amber-700 border-amber-200' },
              { label: 'Attendance', to: '/teacher/attendance', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
              { label: 'Materials', to: '/teacher/materials', color: 'bg-sky-50 text-sky-700 border-sky-200' },
              { label: 'Announcements', to: '/teacher/announcements', color: 'bg-rose-50 text-rose-700 border-rose-200' },
              { label: 'Performance', to: '/teacher/performance', color: 'bg-[#F6F4FF] text-[#583BFF] border-[#583BFF]/20' },
              { label: 'Class Duration', to: '/teacher/class-performance', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
            ].map((item) => (
              <button
                key={item.to}
                onClick={() => navigate(item.to)}
                className={`rounded-2xl border p-3.5 text-left font-display font-bold text-sm ${item.color} active:scale-[0.98] transition`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Desktop layout (preserved) */}
      <div className="hidden lg:block space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard title="Assigned Students" value={stats.totalStudents || 0} icon={Users} color="indigo" />
          <StatCard title="Assigned Batches" value={stats.totalBatches || 0} icon={Grid3X3} color="violet" />
          <StatCard title="My Courses" value={stats.totalCourses || 0} icon={BookOpen} color="emerald" />
          <StatCard title="Pending Evaluations" value={stats.pendingEvaluations || 0} icon={ClipboardCheck} color="amber" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <DashboardCard
            title="Today's & Upcoming Classes"
            action={
              <div className="flex items-center gap-3">
                <button onClick={() => navigate('/teacher/calendar')} className="text-xs font-semibold text-[#583BFF] hover:underline inline-flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5" /> Calendar
                </button>
                <button onClick={() => navigate('/teacher/classes')} className="text-xs font-semibold text-[#583BFF] hover:underline">Manage</button>
              </div>
            }
          >
            <div className="space-y-3">
              {(data?.upcomingClasses || []).length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming classes scheduled.</p>
              ) : (
                data.upcomingClasses.map((cl) => <ClassCard key={cl._id} session={cl} />)
              )}
            </div>
          </DashboardCard>

          <DashboardCard
            title="Recent Student Submissions"
            action={<button onClick={() => navigate('/teacher/submissions')} className="text-xs font-semibold text-[#583BFF] hover:underline">Evaluate</button>}
          >
            <div className="space-y-3">
              {(data?.recentSubmissions || []).length === 0 ? (
                <p className="text-xs text-slate-500">No submissions received yet.</p>
              ) : (
                data.recentSubmissions.map((sub) => (
                  <div key={sub._id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{sub.student?.name}</p>
                      <p className="text-xs text-slate-500">{sub.assignment?.title}</p>
                    </div>
                    <StatusBadge status={sub.status} />
                  </div>
                ))
              )}
            </div>
          </DashboardCard>
        </div>

        {/* My Class Performance Summary */}
        <DashboardCard
          title="My Class Performance"
          subtitle="Verified classroom duration, shortfall tracking, and review decisions"
          action={
            <button onClick={() => navigate('/teacher/class-performance')} className="text-xs font-semibold text-[#583BFF] hover:underline">
              Open Full Report
            </button>
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
              <p className="text-[11px] text-slate-500">Scheduled / Done</p>
              <p className="font-display font-bold text-lg mt-0.5">{perf?.summary?.totalScheduled || 0} / {perf?.summary?.totalCompleted || 0}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40">
              <p className="text-[11px] text-slate-500 flex items-center gap-1"><Clock className="w-3 h-3" /> Avg Completion</p>
              <p className="font-display font-bold text-lg text-indigo-600 mt-0.5">{perf?.summary?.averageCompletion ?? 100}%</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40">
              <p className="text-[11px] text-slate-500">On Time</p>
              <p className="font-display font-bold text-lg text-emerald-600 mt-0.5">{perf?.summary?.completedOnTime || 0}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40">
              <p className="text-[11px] text-slate-500">With Shortfall</p>
              <p className="font-display font-bold text-lg text-amber-600 mt-0.5">{perf?.summary?.classesWithShortfall || 0}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40">
              <p className="text-[11px] text-slate-500 flex items-center gap-1"><ShieldAlert className="w-3 h-3" /> Approved Fines</p>
              <p className="font-display font-bold text-lg text-rose-600 mt-0.5">₹{(perf?.summary?.approvedPenaltiesAmount || 0).toLocaleString()}</p>
            </div>
          </div>
        </DashboardCard>
      </div>
    </div>
  );
};
