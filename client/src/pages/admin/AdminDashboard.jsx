import { useEffect, useState } from 'react';
import {
  Users, GraduationCap, BookOpen, Grid3X3, FileText, CheckCircle2, Video, Activity,
  CreditCard, Award, LifeBuoy, Clock, Check, X, Layers, BarChart3, Bell, Settings, ShieldAlert, MessageCircle, CalendarDays, FolderOpen,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  AreaChart, Area, PieChart, Pie, Cell,
} from 'recharts';
import api from '../../api/axios';
import { DashboardCard, StatCard, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const COLORS = ['#583BFF', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

const QUICK_LINKS = [
  { label: 'Students', to: '/admin/students', icon: GraduationCap, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { label: 'Teachers', to: '/admin/teachers', icon: Users, color: 'bg-violet-50 text-violet-700 border-violet-200' },
  { label: 'Courses', to: '/admin/courses', icon: BookOpen, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { label: 'Programs', to: '/admin/programs', icon: Layers, color: 'bg-sky-50 text-sky-700 border-sky-200' },
  { label: 'Batches', to: '/admin/batches', icon: Grid3X3, color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { label: 'Classes', to: '/admin/classes', icon: Video, color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { label: 'Calendar', to: '/admin/calendar', icon: CalendarDays, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { label: 'Study Materials', to: '/admin/materials', icon: FolderOpen, color: 'bg-violet-50 text-violet-700 border-violet-200' },
  { label: 'Class Monitoring', to: '/admin/monitoring', icon: Activity, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { label: 'Penalty History', to: '/admin/penalties', icon: ShieldAlert, color: 'bg-rose-50 text-rose-700 border-rose-200' },
  { label: 'WhatsApp Hub', to: '/admin/whatsapp', icon: MessageCircle, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { label: 'Assignments', to: '/admin/assignments', icon: FileText, color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { label: 'Payments', to: '/admin/payments', icon: CreditCard, color: 'bg-teal-50 text-teal-700 border-teal-200' },
  { label: 'Certificates', to: '/admin/certificates', icon: Award, color: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  { label: 'Reports', to: '/admin/reports', icon: BarChart3, color: 'bg-rose-50 text-rose-700 border-rose-200' },
  { label: 'Announcements', to: '/admin/notifications', icon: Bell, color: 'bg-orange-50 text-orange-700 border-orange-200' },
  { label: 'Settings', to: '/admin/settings', icon: Settings, color: 'bg-slate-100 text-slate-700 border-slate-200' },
];

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get('/admin/overview')
      .then((res) => setData(res.data))
      .catch((err) => showToast(err.message || 'Failed to load dashboard', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleBatchApproval = async (userId, action) => {
    try {
      await api.put(`/students/${userId}`, { batchApprovalAction: action });
      showToast(action === 'approve' ? 'Batch request approved' : 'Batch request rejected');
      load();
    } catch (err) {
      showToast(err.message || 'Action failed', 'error');
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  const stats = data?.stats || {};
  const pendingRequests = data?.pendingBatchRequests || [];

  const topStats = [
    { icon: GraduationCap, label: 'Students', value: stats.totalStudents || 0, sub: `${stats.activeStudents || 0} active`, color: 'text-[#583BFF] bg-[#F6F4FF]', to: '/admin/students' },
    { icon: Users, label: 'Teachers', value: stats.totalTeachers || 0, sub: 'Faculty members', color: 'text-violet-600 bg-violet-50', to: '/admin/teachers' },
    { icon: BookOpen, label: 'Courses', value: stats.totalCourses || 0, sub: `${stats.totalBatches || 0} batches`, color: 'text-emerald-600 bg-emerald-50', to: '/admin/courses' },
    { icon: CreditCard, label: 'Revenue', value: `₹${(stats.totalRevenue || 0).toLocaleString()}`, sub: `₹${(stats.pendingFees || 0).toLocaleString()} pending`, color: 'text-amber-600 bg-amber-50', to: '/admin/payments' },
  ];

  return (
    <div className="space-y-5">
      {/* Mobile layout */}
      <div className="lg:hidden space-y-5">
        <div>
          <h2 className="font-display font-extrabold text-2xl text-[#101828] dark:text-white">Super Admin</h2>
          <p className="text-sm text-slate-500 mt-0.5">Complete platform overview & quick controls</p>
        </div>

        {/* Stats 2×2 */}
        <div className="grid grid-cols-2 gap-2.5">
          {topStats.map((s) => (
            <button
              key={s.label}
              onClick={() => navigate(s.to)}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-4 text-left active:scale-[0.98] transition"
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2 ${s.color}`}>
                <s.icon className="w-4 h-4" />
              </div>
              <p className="font-display font-extrabold text-xl text-[#101828] dark:text-white">{s.value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
              <p className="text-[10px] text-slate-400">{s.sub}</p>
            </button>
          ))}
        </div>

        {/* Secondary stats */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: CheckCircle2, label: 'Attendance', value: `${stats.overallAttendance ?? 100}%`, to: '/admin/classes' },
            { icon: FileText, label: 'Submissions', value: stats.totalSubmissions || 0, to: '/admin/assignments' },
            { icon: LifeBuoy, label: 'Open Tickets', value: stats.openTickets || 0, to: '/admin/settings' },
          ].map((s) => (
            <button
              key={s.label}
              onClick={() => navigate(s.to)}
              className="rounded-2xl bg-[#F6F4FF] dark:bg-indigo-950/30 p-3 text-center active:scale-[0.98] transition"
            >
              <s.icon className="w-4 h-4 text-[#583BFF] mx-auto mb-1" />
              <p className="font-display font-bold text-lg text-[#101828] dark:text-white">{s.value}</p>
              <p className="text-[10px] text-slate-500">{s.label}</p>
            </button>
          ))}
        </div>

        {/* Pending Batch Approvals */}
        {pendingRequests.length > 0 && (
          <section className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Pending Batch Requests ({pendingRequests.length})
              </p>
            </div>
            {pendingRequests.map((req) => (
              <div key={req._id} className="bg-white dark:bg-slate-900 rounded-xl p-3 flex items-center justify-between gap-2 border border-amber-100 dark:border-slate-800">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{req.user?.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">Wants: {req.pendingBatch?.name}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleBatchApproval(req.user?._id, 'approve')}
                    className="p-1.5 rounded-lg bg-emerald-600 text-white"
                    title="Approve"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleBatchApproval(req.user?._id, 'reject')}
                    className="p-1.5 rounded-lg bg-rose-600 text-white"
                    title="Reject"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Quick Links */}
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">All Management Modules</p>
          <div className="grid grid-cols-2 gap-2.5">
            {QUICK_LINKS.map((item) => (
              <button
                key={item.to}
                onClick={() => navigate(item.to)}
                className={`rounded-2xl border p-3.5 text-left font-display font-bold text-xs flex items-center gap-2 ${item.color} active:scale-[0.98] transition`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        {(data?.recentActivities || []).length > 0 && (
          <section>
            <h3 className="font-display font-bold text-sm text-[#101828] dark:text-white mb-3">Recent Activity</h3>
            <div className="space-y-2">
              {data.recentActivities.slice(0, 8).map((act) => (
                <div key={act._id} className="rounded-xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-3.5 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#F6F4FF] text-[#583BFF] flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#101828] dark:text-white truncate">{act.action}</p>
                    <p className="text-[10px] text-slate-400 truncate">{act.details} • {act.user?.name || 'System'} • {new Date(act.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Desktop layout */}
      <div className="hidden lg:block space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div onClick={() => navigate('/admin/students')} className="cursor-pointer">
            <StatCard title="Total Students" value={stats.totalStudents || 0} subtitle={`${stats.activeStudents || 0} active`} icon={GraduationCap} color="indigo" />
          </div>
          <div onClick={() => navigate('/admin/teachers')} className="cursor-pointer">
            <StatCard title="Total Teachers" value={stats.totalTeachers || 0} subtitle="Faculty members" icon={Users} color="violet" />
          </div>
          <div onClick={() => navigate('/admin/courses')} className="cursor-pointer">
            <StatCard title="Courses & Batches" value={`${stats.totalCourses || 0} / ${stats.totalBatches || 0}`} subtitle={`${stats.totalPrograms || 0} programs`} icon={BookOpen} color="emerald" />
          </div>
          <div onClick={() => navigate('/admin/payments')} className="cursor-pointer">
            <StatCard title="Fee Collection" value={`₹${(stats.totalRevenue || 0).toLocaleString()}`} subtitle={`₹${(stats.pendingFees || 0).toLocaleString()} outstanding`} icon={CreditCard} color="amber" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div onClick={() => navigate('/admin/classes')} className="cursor-pointer">
            <StatCard title="Overall Attendance" value={`${stats.overallAttendance ?? 100}%`} subtitle={`${stats.upcomingClasses || 0} upcoming classes`} icon={CheckCircle2} color="emerald" />
          </div>
          <div onClick={() => navigate('/admin/assignments')} className="cursor-pointer">
            <StatCard title="Assignments / Subs" value={`${stats.totalAssignments || 0} / ${stats.totalSubmissions || 0}`} icon={FileText} color="indigo" />
          </div>
          <div onClick={() => navigate('/admin/certificates')} className="cursor-pointer">
            <StatCard title="Certificates Issued" value={stats.totalCertificates || 0} icon={Award} color="violet" />
          </div>
          <div onClick={() => navigate('/admin/settings')} className="cursor-pointer">
            <StatCard title="Open Support Tickets" value={stats.openTickets || 0} subtitle={`${stats.pendingBatchApprovals || 0} batch approvals`} icon={LifeBuoy} color="rose" />
          </div>
        </div>

        {pendingRequests.length > 0 && (
          <DashboardCard title="Pending Batch Approval Requests" subtitle="Students requesting batch enrollment">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingRequests.map((req) => (
                <div key={req._id} className="p-3.5 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{req.user?.name} <span className="text-xs font-normal text-slate-500">({req.user?.email})</span></p>
                    <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">Requested Batch: <strong>{req.pendingBatch?.name}</strong> ({req.pendingBatch?.code})</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => handleBatchApproval(req.user?._id, 'approve')} className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button onClick={() => handleBatchApproval(req.user?._id, 'reject')} className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1">
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </DashboardCard>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <DashboardCard title="Course Enrollment Statistics" subtitle="Active enrollments per course">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.courseStats || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="enrolled" fill="#583BFF" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </DashboardCard>

          <DashboardCard title="Student Enrollment Trend" subtitle="Enrollments over time">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.enrollmentChart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="students" stroke="#583BFF" fill="#583BFF" fillOpacity={0.18} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </DashboardCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <DashboardCard title="Assignment Completion" subtitle="Submission status distribution">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data?.submissionStats || []} dataKey="count" nameKey="status" cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={4}>
                    {(data?.submissionStats || []).map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </DashboardCard>

          <DashboardCard title="Recent Platform Activity" subtitle="Latest actions across RUZANN" className="lg:col-span-2">
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {(data?.recentActivities || []).length === 0 ? (
                <p className="text-xs text-slate-500">No recent activity logged yet.</p>
              ) : (
                data.recentActivities.map((act) => (
                  <div key={act._id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 rounded-xl bg-[#F6F4FF] dark:bg-indigo-950 text-[#583BFF]">
                        <Activity className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{act.action}</p>
                        <p className="text-xs text-slate-500 truncate">{act.details} • {act.user?.name || 'System'}</p>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">{new Date(act.createdAt).toLocaleDateString()}</span>
                  </div>
                ))
              )}
            </div>
          </DashboardCard>
        </div>
      </div>
    </div>
  );
};
