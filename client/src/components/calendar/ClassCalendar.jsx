import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  Users,
  User,
  Video,
  Copy,
  Edit2,
  XCircle,
  Trash2,
  Archive,
  Plus,
  Filter,
  AlertTriangle,
  FileText,
  Send,
  CheckCircle2,
} from 'lucide-react';
import api from '../../api/axios';
import { Modal, StatusBadge } from '../ui';
import { useToast } from '../../context/ToastContext';

const VIEWS = [
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
  { id: 'day', label: 'Day' },
  { id: 'agenda', label: 'Agenda' },
];

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 06:00 -> 21:00

const toDateKey = (d) => {
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const toUtcDateKey = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

const parseTimeMinutes = (hhmm = '09:00') => {
  const [h = 9, m = 0] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
};

const calcDurationMinutes = (start = '17:00', end = '18:00') => {
  let diff = parseTimeMinutes(end) - parseTimeMinutes(start);
  if (diff <= 0) diff += 24 * 60;
  return diff;
};

const needsAdminAttention = (ev) =>
  ev.cancellationReviewStatus === 'pending_review' ||
  (ev.rescheduleRequests || []).some((r) => r.status === 'pending');

const eventStyle = (ev) => {
  if (ev._kind === 'assignment') {
    return 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700';
  }
  if (ev.status === 'live') {
    return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-400 ring-1 ring-emerald-400/50';
  }
  if (ev.status === 'cancelled') {
    return needsAdminAttention(ev)
      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 border-amber-400 ring-1 ring-amber-400'
      : 'bg-rose-50/70 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 border-rose-200 line-through opacity-80';
  }
  if (ev.status === 'completed') {
    return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  }
  if (needsAdminAttention(ev)) {
    return 'bg-[#F5F3FF] dark:bg-indigo-950/60 text-[#583BFF] dark:text-indigo-200 border-amber-400 ring-1 ring-amber-400';
  }
  return 'bg-[#F5F3FF] dark:bg-indigo-950/50 text-[#583BFF] dark:text-indigo-200 border-[#583BFF]/30';
};

export const ClassCalendar = ({
  role = 'student',
  data,
  filters,
  setFilters,
  onRefresh,
  showWidgets = true,
}) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [view, setView] = useState('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [showFilters, setShowFilters] = useState(false);

  // Selected event panel
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Schedule / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [form, setForm] = useState({
    title: '',
    subject: '',
    description: '',
    course: '',
    batch: '',
    teacher: '',
    classType: 'group',
    assignedStudent: '',
    date: toDateKey(new Date()),
    startTime: '17:00',
    endTime: '18:00',
    scheduledDuration: 60,
  });
  const [savingForm, setSavingForm] = useState(false);

  // Cancel Modal
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  // Teacher Reschedule Request Modal
  const [reschedTarget, setReschedTarget] = useState(null);
  const [reschedForm, setReschedForm] = useState({
    requestedDate: '',
    requestedStartTime: '17:00',
    requestedEndTime: '18:00',
    reason: '',
  });

  // Super Admin Delete / Archive Modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteMode, setDeleteMode] = useState('archive');
  const [deleteReason, setDeleteReason] = useState('');

  const classes = data?.classes || [];
  const assignments = data?.assignments || [];
  const filterOptions = data?.filterOptions || {};
  const permissions = data?.permissions || {};
  const widgets = data?.widgets || {};

  // Combine class sessions and assignment deadlines cleanly for calendar grid
  const eventsByDate = useMemo(() => {
    const map = new Map();
    const push = (key, item) => {
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    };

    classes.forEach((c) => {
      push(toUtcDateKey(c.date), { ...c, _kind: 'class' });
    });

    if (role === 'student') {
      assignments.forEach((a) => {
        push(toUtcDateKey(a.deadline), { ...a, _kind: 'assignment', startTime: '23:59', title: `Due: ${a.title}` });
      });
    }

    map.forEach((arr) => {
      arr.sort((a, b) => parseTimeMinutes(a.startTime) - parseTimeMinutes(b.startTime));
    });
    return map;
  }, [classes, assignments, role]);

  const monthGridDays = useMemo(() => {
    const first = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(start);
      d.setDate(start.getDate() + idx);
      return d;
    });
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const shiftCursor = (dir) => {
    const next = new Date(cursorDate);
    if (view === 'month') next.setMonth(next.getMonth() + dir);
    else if (view === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursorDate(next);
  };

  const openScheduleModal = (presetDate = null) => {
    setEditingClass(null);
    setForm({
      title: '',
      subject: '',
      description: '',
      course: '',
      batch: '',
      teacher: filterOptions.teachers?.[0]?._id || '',
      classType: 'group',
      assignedStudent: '',
      date: presetDate || toDateKey(cursorDate),
      startTime: '17:00',
      endTime: '18:00',
      scheduledDuration: 60,
    });
    setFormOpen(true);
  };

  const openEditModal = (cl) => {
    setEditingClass(cl);
    setForm({
      title: cl.title || '',
      subject: cl.subject || '',
      description: cl.description || '',
      course: cl.course?._id || '',
      batch: cl.batch?._id || '',
      teacher: cl.teacher?._id || '',
      classType: cl.classType || cl.course?.classType || 'group',
      assignedStudent: cl.assignedStudent?._id || '',
      date: toUtcDateKey(cl.date),
      startTime: cl.startTime || '17:00',
      endTime: cl.endTime || '18:00',
      scheduledDuration: cl.scheduledDuration || calcDurationMinutes(cl.startTime, cl.endTime),
    });
    setFormOpen(true);
  };

  const handleSaveClass = async (e) => {
    e.preventDefault();
    setSavingForm(true);
    try {
      if (editingClass) {
        await api.put(`/classes/${editingClass._id}`, form);
        showToast('Class updated / rescheduled cleanly');
      } else {
        await api.post('/classes', form);
        showToast('Class scheduled on calendar with LiveKit room link');
      }
      setFormOpen(false);
      setSelectedEvent(null);
      onRefresh();
    } catch (err) {
      showToast(err.message || 'Failed to save class', 'error');
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    try {
      await api.post(`/classes/${cancelTarget._id}/cancel`, { reason: cancelReason });
      showToast('Class cancelled and notifications sent');
      setCancelTarget(null);
      setSelectedEvent(null);
      onRefresh();
    } catch (err) {
      showToast(err.message || 'Cancellation failed', 'error');
    }
  };

  const handleRequestReschedule = async (e) => {
    e.preventDefault();
    if (!reschedTarget) return;
    try {
      await api.post(`/classes/${reschedTarget._id}/reschedule-request`, reschedForm);
      showToast('Reschedule request submitted to Super Admin');
      setReschedTarget(null);
      setSelectedEvent(null);
      onRefresh();
    } catch (err) {
      showToast(err.message || 'Failed to submit request', 'error');
    }
  };

  const handleDeleteOrArchive = async (e) => {
    e.preventDefault();
    if (!deleteTarget) return;
    try {
      await api.delete(`/classes/${deleteTarget._id}`, {
        params: { mode: deleteMode, reason: deleteReason },
      });
      showToast(deleteMode === 'permanent' ? 'Future class permanently deleted' : 'Class archived (history preserved)');
      setDeleteTarget(null);
      setSelectedEvent(null);
      onRefresh();
    } catch (err) {
      showToast(err.message || 'Action failed', 'error');
    }
  };

  const selectedCourseObj = (filterOptions.courses || []).find((c) => c._id === form.course);
  const resolvedFormType = selectedCourseObj?.classType || form.classType || 'group';
  const selectedBatchStudents =
    (filterOptions.batches || []).find((b) => b._id === form.batch)?.students ||
    filterOptions.students ||
    [];

  const getHoursUntil = (cl) => {
    if (!cl) return 0;
    const base = cl.scheduledStart
      ? new Date(cl.scheduledStart)
      : new Date(`${toUtcDateKey(cl.date)}T${cl.startTime || '17:00'}:00`);
    return Math.round(((base.getTime() - Date.now()) / 3600000) * 10) / 10;
  };

  const canPermanentlyDelete = (cl) => {
    if (!cl || role !== 'admin') return false;
    if (['completed', 'live'].includes(cl.status) || cl.actualStart) return false;
    const sched = cl.scheduledStart ? new Date(cl.scheduledStart) : new Date(cl.date);
    return sched.getTime() > Date.now();
  };

  const todayKey = toDateKey(new Date());
  const headerTitle =
    view === 'month'
      ? cursorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : view === 'week'
        ? `${weekDays[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${weekDays[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
        : cursorDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div className="space-y-4">
      {/* Role Calendar Widgets */}
      {showWidgets && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
          {role === 'admin' && (
            <>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Today&apos;s Classes</p>
                <p className="font-display font-extrabold text-xl text-[#101828] dark:text-white mt-0.5">{widgets.todayTotal || 0}</p>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3.5">
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Ongoing Now</p>
                <p className="font-display font-extrabold text-xl text-emerald-700 dark:text-emerald-300 mt-0.5">{widgets.ongoing || 0}</p>
              </div>
              <div className="rounded-2xl bg-[#F6F4FF] dark:bg-indigo-950/30 border border-[#583BFF]/20 p-3.5">
                <p className="text-[11px] font-semibold text-[#583BFF]">Upcoming</p>
                <p className="font-display font-extrabold text-xl text-[#583BFF] mt-0.5">{widgets.upcoming || 0}</p>
              </div>
              <div className="rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 p-3.5">
                <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">Cancelled</p>
                <p className="font-display font-extrabold text-xl text-rose-700 dark:text-rose-300 mt-0.5">{widgets.cancelled || 0}</p>
              </div>
              <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 col-span-2 lg:col-span-1">
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">Pending Reviews</p>
                <p className="font-display font-extrabold text-xl text-amber-800 dark:text-amber-200 mt-0.5">{widgets.pendingCancellationReviews || 0}</p>
              </div>
            </>
          )}

          {role === 'teacher' && (
            <>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Today&apos;s Classes</p>
                <p className="font-display font-extrabold text-xl text-[#101828] dark:text-white mt-0.5">{widgets.todayClassesCount || 0}</p>
              </div>
              <div className="rounded-2xl bg-[#F6F4FF] dark:bg-indigo-950/30 border border-[#583BFF]/20 p-3.5">
                <p className="text-[11px] font-semibold text-[#583BFF]">Weekly Hours</p>
                <p className="font-display font-extrabold text-xl text-[#583BFF] mt-0.5">{widgets.weeklyTeachingHours || 0}h</p>
              </div>
              <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5">
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">Cancelled / Rescheduled</p>
                <p className="font-display font-extrabold text-xl text-amber-800 dark:text-amber-200 mt-0.5">{widgets.cancelledOrRescheduledCount || 0}</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-3.5 col-span-2">
                <p className="text-[11px] font-semibold text-slate-500">Next Upcoming Class</p>
                {widgets.nextUpcomingClass ? (
                  <p className="font-display font-bold text-sm text-[#101828] dark:text-white truncate mt-0.5">
                    {widgets.nextUpcomingClass.title} • {new Date(widgets.nextUpcomingClass.date).toLocaleDateString()} {widgets.nextUpcomingClass.startTime}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 mt-1">No upcoming classes</p>
                )}
              </div>
            </>
          )}

          {role === 'student' && (
            <>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Today&apos;s Classes</p>
                <p className="font-display font-extrabold text-xl text-[#101828] dark:text-white mt-0.5">{widgets.todayClassesCount || 0}</p>
              </div>
              <div className="rounded-2xl bg-[#F6F4FF] dark:bg-indigo-950/30 border border-[#583BFF]/20 p-3.5">
                <p className="text-[11px] font-semibold text-[#583BFF]">Weekly Sessions</p>
                <p className="font-display font-extrabold text-xl text-[#583BFF] mt-0.5">{widgets.weeklyScheduleCount || 0}</p>
              </div>
              <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5">
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">Upcoming Deadlines</p>
                <p className="font-display font-extrabold text-xl text-amber-800 dark:text-amber-200 mt-0.5">{widgets.upcomingAssignmentsCount || 0}</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-3.5 col-span-2">
                <p className="text-[11px] font-semibold text-slate-500">Next Upcoming Class</p>
                {widgets.nextUpcomingClass ? (
                  <p className="font-display font-bold text-sm text-[#101828] dark:text-white truncate mt-0.5">
                    {widgets.nextUpcomingClass.title} • {new Date(widgets.nextUpcomingClass.date).toLocaleDateString()} {widgets.nextUpcomingClass.startTime}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 mt-1">All caught up!</p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Teacher-wise Daily Schedule summary for Admin */}
      {role === 'admin' && showWidgets && (widgets.teacherDailySchedule || []).length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-3.5">
          <p className="text-xs font-bold text-[#101828] dark:text-white mb-2">Today&apos;s Teacher-Wise Schedule</p>
          <div className="flex flex-wrap gap-2">
            {widgets.teacherDailySchedule.map((item) => (
              <div key={item.teacherName} className="px-3 py-1.5 rounded-xl bg-[#F6F4FF] dark:bg-indigo-950/40 text-xs flex items-center gap-2">
                <span className="font-bold text-[#101828] dark:text-white">{item.teacherName}</span>
                <span className="text-[#583BFF] font-semibold">{item.total} class(es)</span>
                {item.live > 0 && <span className="text-emerald-600 font-bold">• {item.live} live</span>}
                {item.cancelled > 0 && <span className="text-rose-600 font-bold">• {item.cancelled} cancelled</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Google Calendar Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCursorDate(new Date())}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Today
            </button>
            <div className="flex items-center">
              <button onClick={() => shiftCursor(-1)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Previous">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={() => shiftCursor(1)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Next">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h3 className="font-display font-bold text-sm sm:text-base text-[#101828] dark:text-white">{headerTitle}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setView(v.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    view === v.id ? 'bg-[#583BFF] text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowFilters((s) => !s)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                showFilters ? 'border-[#583BFF] bg-[#F6F4FF] text-[#583BFF]' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5" /> Filters
            </button>

            {permissions.canCreate && (
              <button
                onClick={() => openScheduleModal()}
                className="px-3.5 py-1.5 rounded-xl bg-[#583BFF] hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Schedule
              </button>
            )}
          </div>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#583BFF]" /> Scheduled</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Ongoing (Live)</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Completed</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Cancelled</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Needs Admin Review</span>
          {role === 'student' && (
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Assignment Due</span>
          )}
        </div>

        {/* Collapsible Filters */}
        {showFilters && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            {role === 'admin' && (
              <select
                value={filters.teacherId || ''}
                onChange={(e) => setFilters({ ...filters, teacherId: e.target.value })}
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">All Teachers</option>
                {(filterOptions.teachers || []).map((t) => (
                  <option key={t._id} value={t._id}>{t.name}</option>
                ))}
              </select>
            )}
            {(role === 'admin' || role === 'teacher') && (
              <select
                value={filters.studentId || ''}
                onChange={(e) => setFilters({ ...filters, studentId: e.target.value })}
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">All Students</option>
                {(filterOptions.students || []).map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            )}
            <select
              value={filters.courseId || ''}
              onChange={(e) => setFilters({ ...filters, courseId: e.target.value })}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">All Courses</option>
              {(filterOptions.courses || []).map((c) => (
                <option key={c._id} value={c._id}>{c.title}</option>
              ))}
            </select>
            <select
              value={filters.batchId || ''}
              onChange={(e) => setFilters({ ...filters, batchId: e.target.value })}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">All Batches</option>
              {(filterOptions.batches || []).map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>
            <select
              value={filters.classType || 'all'}
              onChange={(e) => setFilters({ ...filters, classType: e.target.value })}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="all">1:1 &amp; Group</option>
              <option value="one_to_one">1:1 Personal</option>
              <option value="group">Group Classes</option>
            </select>
            <select
              value={filters.status || 'all'}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="all">All Statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="live">Ongoing</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <div className="flex gap-1 col-span-2 sm:col-span-1">
              <input
                type="date"
                value={filters.from || ''}
                onChange={(e) => setFilters({ ...filters, from: e.target.value })}
                className="w-1/2 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                title="From date"
              />
              <input
                type="date"
                value={filters.to || ''}
                onChange={(e) => setFilters({ ...filters, to: e.target.value })}
                className="w-1/2 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                title="To date"
              />
            </div>
          </div>
        )}
      </div>

      {/* MONTH VIEW */}
      {view === 'month' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2 text-center text-[11px] font-bold uppercase text-slate-500">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthGridDays.map((dayObj) => {
              const key = toDateKey(dayObj);
              const isCurrentMonth = dayObj.getMonth() === cursorDate.getMonth();
              const isToday = key === todayKey;
              const dayEvents = eventsByDate.get(key) || [];
              return (
                <div
                  key={key}
                  onClick={() => {
                    setCursorDate(dayObj);
                    if (dayEvents.length === 0 && permissions.canCreate) {
                      openScheduleModal(key);
                    } else if (dayEvents.length > 0) {
                      setView('day');
                    }
                  }}
                  className={`min-h-[86px] sm:min-h-[112px] border-b border-r border-slate-100 dark:border-slate-800 p-1.5 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition ${
                    !isCurrentMonth ? 'bg-slate-50/40 dark:bg-slate-950/30 opacity-50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold inline-flex items-center justify-center ${
                        isToday ? 'bg-[#583BFF] text-white' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {dayObj.getDate()}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-semibold text-slate-400">{dayEvents.length}</span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <button
                        type="button"
                        key={ev._id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEvent(ev);
                        }}
                        className={`w-full text-left px-1.5 py-0.5 rounded-md border text-[10px] font-semibold truncate block ${eventStyle(ev)}`}
                      >
                        {ev._kind === 'assignment' ? '📝 ' : `${ev.startTime} `}
                        {ev.title}
                      </button>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="block text-[10px] font-bold text-[#583BFF] px-1">
                        +{dayEvents.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {view === 'week' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-8 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
              <div className="p-2 text-[11px] font-bold text-slate-400">Time</div>
              {weekDays.map((d) => {
                const k = toDateKey(d);
                const isToday = k === todayKey;
                return (
                  <div
                    key={k}
                    onClick={() => {
                      setCursorDate(d);
                      setView('day');
                    }}
                    className={`p-2 text-center cursor-pointer ${isToday ? 'bg-[#F5F3FF] dark:bg-indigo-950/40 text-[#583BFF]' : ''}`}
                  >
                    <p className="text-[10px] font-bold uppercase">{d.toLocaleDateString(undefined, { weekday: 'short' })}</p>
                    <p className="text-sm font-extrabold">{d.getDate()}</p>
                  </div>
                );
              })}
            </div>
            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {HOURS.map((hr) => (
                <div key={hr} className="grid grid-cols-8 min-h-[54px]">
                  <div className="p-2 text-[10px] font-mono text-slate-400 border-r border-slate-100 dark:border-slate-800">
                    {String(hr).padStart(2, '0')}:00
                  </div>
                  {weekDays.map((d) => {
                    const key = toDateKey(d);
                    const slotEvents = (eventsByDate.get(key) || []).filter((ev) => {
                      const startH = Math.floor(parseTimeMinutes(ev.startTime) / 60);
                      return startH === hr || (hr === 21 && startH >= 21);
                    });
                    return (
                      <div key={key} className="p-1 border-r border-slate-100 dark:border-slate-800 space-y-1">
                        {slotEvents.map((ev) => (
                          <button
                            type="button"
                            key={ev._id}
                            onClick={() => setSelectedEvent(ev)}
                            className={`w-full text-left p-1.5 rounded-lg border text-[10px] font-semibold block ${eventStyle(ev)}`}
                          >
                            <p className="truncate font-bold">{ev.title}</p>
                            <p className="truncate opacity-80">
                              {ev._kind === 'assignment' ? 'Deadline' : `${ev.startTime}–${ev.endTime} • ${ev.classType === 'one_to_one' ? '1:1' : 'Group'}`}
                            </p>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DAY VIEW */}
      {view === 'day' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {HOURS.map((hr) => {
            const key = toDateKey(cursorDate);
            const slotEvents = (eventsByDate.get(key) || []).filter((ev) => {
              const startH = Math.floor(parseTimeMinutes(ev.startTime) / 60);
              return startH === hr || (hr === 21 && startH >= 21);
            });
            return (
              <div key={hr} className="flex min-h-[60px]">
                <div className="w-20 shrink-0 p-3 text-xs font-mono text-slate-400 border-r border-slate-100 dark:border-slate-800">
                  {String(hr).padStart(2, '0')}:00
                </div>
                <div className="flex-1 p-2 space-y-2">
                  {slotEvents.map((ev) => (
                    <div
                      key={ev._id}
                      onClick={() => setSelectedEvent(ev)}
                      className={`p-3 rounded-xl border cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${eventStyle(ev)}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-sm">{ev.title}</span>
                          {ev._kind === 'class' && (
                            <span className="px-2 py-0.5 rounded-full bg-white/80 text-[10px] font-bold">
                              {ev.classType === 'one_to_one' ? '1:1 Personal' : 'Group'}
                            </span>
                          )}
                          <StatusBadge status={ev._kind === 'assignment' ? 'Pending' : ev.status} />
                        </div>
                        {ev._kind === 'class' ? (
                          <p className="text-xs opacity-85 mt-0.5">
                            {ev.startTime}–{ev.endTime} ({ev.scheduledDuration || 60}m) • {ev.teacher?.name || 'Teacher'} •{' '}
                            {ev.classType === 'one_to_one' && ev.assignedStudent?.name ? ev.assignedStudent.name : ev.batch?.name}
                          </p>
                        ) : (
                          <p className="text-xs opacity-85 mt-0.5">{ev.course?.title} • Assignment Deadline</p>
                        )}
                      </div>
                      {ev._kind === 'class' && ev.status !== 'cancelled' && ev.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/classroom/${ev._id}`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#583BFF] text-white text-xs font-semibold shrink-0"
                        >
                          {ev.status === 'live' ? 'Join Live' : 'Classroom'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AGENDA / LIST VIEW */}
      {view === 'agenda' && (
        <div className="space-y-3">
          {Array.from(eventsByDate.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([dateKey, items]) => (
              <div key={dateKey} className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-4 space-y-2.5">
                <h4 className="font-display font-bold text-xs uppercase tracking-wider text-[#583BFF]">
                  {new Date(`${dateKey}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
                </h4>
                <div className="space-y-2">
                  {items.map((ev) => (
                    <div
                      key={ev._id}
                      onClick={() => setSelectedEvent(ev)}
                      className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-3 ${eventStyle(ev)}`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{ev.title}</p>
                        {ev._kind === 'class' ? (
                          <p className="text-xs opacity-80 truncate">
                            {ev.startTime}–{ev.endTime} • {ev.course?.title} • {ev.teacher?.name} •{' '}
                            {ev.classType === 'one_to_one' ? `1:1 (${ev.assignedStudent?.name || 'Student'})` : ev.batch?.name}
                          </p>
                        ) : (
                          <p className="text-xs opacity-80 truncate">Assignment Deadline • {ev.course?.title}</p>
                        )}
                      </div>
                      <StatusBadge status={ev._kind === 'assignment' ? 'Pending' : ev.status} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          {eventsByDate.size === 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              No scheduled classes match the selected filters.
            </div>
          )}
        </div>
      )}

      {/* EVENT DETAIL MODAL */}
      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title || 'Class Details'}
        subtitle={
          selectedEvent?._kind === 'assignment'
            ? `${selectedEvent.course?.title || 'Course'} • Due ${new Date(selectedEvent.deadline).toLocaleDateString()}`
            : selectedEvent
              ? `${selectedEvent.course?.title || ''} • ${selectedEvent.subject || ''}`
              : undefined
        }
        maxWidth="max-w-xl"
      >
        {selectedEvent && selectedEvent._kind === 'assignment' ? (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 dark:text-slate-300">{selectedEvent.description || 'Complete and upload before deadline.'}</p>
            <button
              onClick={() => navigate('/student/assignments')}
              className="w-full py-2.5 rounded-xl bg-[#583BFF] text-white font-semibold"
            >
              Open Assignments
            </button>
          </div>
        ) : selectedEvent ? (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedEvent.status} />
              <StatusBadge
                status={selectedEvent.classType || 'group'}
                label={selectedEvent.classType === 'one_to_one' ? '1:1 Personal Class' : 'Group Class'}
              />
              {selectedEvent.cancellationType && <StatusBadge status={selectedEvent.cancellationType} />}
              {selectedEvent.cancellationReviewStatus && selectedEvent.cancellationReviewStatus !== 'none' && (
                <StatusBadge status={selectedEvent.cancellationReviewStatus} />
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
              <p><strong>Teacher:</strong> {selectedEvent.teacher?.name || '—'}</p>
              <p>
                <strong>{selectedEvent.classType === 'one_to_one' ? 'Assigned Student' : 'Batch'}:</strong>{' '}
                {selectedEvent.classType === 'one_to_one'
                  ? selectedEvent.assignedStudent?.name || selectedEvent.batch?.name
                  : selectedEvent.batch?.name || '—'}
              </p>
              <p><strong>Date &amp; Time:</strong> {new Date(selectedEvent.date).toLocaleDateString()} • {selectedEvent.startTime} – {selectedEvent.endTime} ({selectedEvent.scheduledDuration || 60} min)</p>
              {selectedEvent.livekitRoomId && <p><strong>LiveKit Room:</strong> <code className="text-[11px]">{selectedEvent.livekitRoomId}</code></p>}
              {selectedEvent.status === 'cancelled' && (
                <p className="text-rose-600 font-semibold">
                  Cancelled{selectedEvent.cancellationReason ? `: ${selectedEvent.cancellationReason}` : ''}
                </p>
              )}
              {(selectedEvent.rescheduleCount || 0) > 0 && (
                <p className="text-indigo-600 font-semibold">Rescheduled {selectedEvent.rescheduleCount} time(s)</p>
              )}
            </div>

            {selectedEvent.meetingUrl && selectedEvent.status !== 'cancelled' && selectedEvent.status !== 'completed' && (
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-[#F6F4FF] dark:bg-indigo-950/30">
                <span className="font-mono truncate text-[#583BFF]">{selectedEvent.meetingUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${window.location.origin}${selectedEvent.meetingUrl}`);
                    showToast('Meeting link copied');
                  }}
                  className="inline-flex items-center gap-1 font-bold text-[#583BFF] shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
            )}

            {/* Action buttons strictly matching role & permissions */}
            <div className="flex flex-wrap gap-2 pt-2">
              {selectedEvent.status !== 'cancelled' && selectedEvent.status !== 'completed' && (
                <button
                  onClick={() => navigate(`/classroom/${selectedEvent._id}`)}
                  className="px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <Video className="w-3.5 h-3.5" /> {selectedEvent.status === 'live' ? 'Join Live' : 'Open Classroom'}
                </button>
              )}

              {role === 'admin' && selectedEvent.status !== 'completed' && (
                <button
                  onClick={() => openEditModal(selectedEvent)}
                  className="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-semibold inline-flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit / Reschedule
                </button>
              )}

              {role === 'teacher' && ['scheduled'].includes(selectedEvent.status) && (
                <button
                  onClick={() => {
                    setReschedTarget(selectedEvent);
                    setReschedForm({
                      requestedDate: toUtcDateKey(selectedEvent.date),
                      requestedStartTime: selectedEvent.startTime,
                      requestedEndTime: selectedEvent.endTime,
                      reason: '',
                    });
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-semibold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Request Reschedule
                </button>
              )}

              {permissions.canCancel && ['scheduled'].includes(selectedEvent.status) && (
                <button
                  onClick={() => {
                    setCancelTarget(selectedEvent);
                    setCancelReason('');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 font-semibold inline-flex items-center gap-1.5"
                >
                  <XCircle className="w-3.5 h-3.5" /> Cancel Class
                </button>
              )}

              {role === 'admin' && (
                <button
                  onClick={() => {
                    setDeleteTarget(selectedEvent);
                    setDeleteMode(canPermanentlyDelete(selectedEvent) ? 'archive' : 'archive');
                    setDeleteReason('');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 font-semibold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete / Archive
                </button>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* SCHEDULE / EDIT CLASS MODAL */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingClass ? 'Edit / Reschedule Class' : 'Schedule New Class'}
      >
        <form onSubmit={handleSaveClass} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Class Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              required
              value={form.course}
              onChange={(e) => {
                const cObj = (filterOptions.courses || []).find((c) => c._id === e.target.value);
                setForm({
                  ...form,
                  course: e.target.value,
                  classType: cObj?.classType || 'group',
                  assignedStudent: cObj?.classType === 'one_to_one' ? form.assignedStudent : '',
                });
              }}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">Select Course</option>
              {(filterOptions.courses || []).map((c) => (
                <option key={c._id} value={c._id}>{c.title} ({c.classType === 'one_to_one' ? '1:1' : 'Group'})</option>
              ))}
            </select>
            <select required value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Batch</option>
              {(filterOptions.batches || []).map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>
          </div>
          {role === 'admin' && (
            <select required value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Assign Teacher</option>
              {(filterOptions.teachers || []).map((t) => (
                <option key={t._id} value={t._id}>{t.name}</option>
              ))}
            </select>
          )}
          {resolvedFormType === 'one_to_one' && (
            <select required value={form.assignedStudent} onChange={(e) => setForm({ ...form, assignedStudent: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-violet-300 bg-violet-50/50 dark:bg-slate-800">
              <option value="">Select 1:1 Enrolled Student</option>
              {selectedBatchStudents.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value, scheduledDuration: calcDurationMinutes(e.target.value, form.endTime) })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value, scheduledDuration: calcDurationMinutes(form.startTime, e.target.value) })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="number" min={5} required value={form.scheduledDuration} onChange={(e) => setForm({ ...form, scheduledDuration: Number(e.target.value) })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Close</button>
            <button type="submit" disabled={savingForm} className="px-4 py-2 rounded-xl bg-[#583BFF] text-white text-xs font-semibold">
              {savingForm ? 'Saving...' : editingClass ? 'Save & Notify' : 'Schedule Class'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CANCEL CLASS MODAL */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel: ${cancelTarget?.title || ''}`}
      >
        {cancelTarget && (
          <form onSubmit={handleConfirmCancel} className="space-y-4 text-xs">
            <div className={`p-3 rounded-xl border flex items-start gap-2 ${
              getHoursUntil(cancelTarget) >= (permissions.cancellationNoticeHours ?? 4)
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}>
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Notice left: {getHoursUntil(cancelTarget)}h (Policy threshold: {permissions.cancellationNoticeHours ?? 4}h)</p>
                <p>No automatic fine is imposed; late cancellations are flagged for Super Admin review.</p>
              </div>
            </div>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Mandatory reason for cancellation..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">Keep</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold">Confirm Cancellation</button>
            </div>
          </form>
        )}
      </Modal>

      {/* TEACHER REQUEST RESCHEDULE MODAL */}
      <Modal
        open={Boolean(reschedTarget)}
        onClose={() => setReschedTarget(null)}
        title={`Request Reschedule: ${reschedTarget?.title || ''}`}
        subtitle="Super Admin will review and update the calendar"
      >
        <form onSubmit={handleRequestReschedule} className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <input type="date" required value={reschedForm.requestedDate} onChange={(e) => setReschedForm({ ...reschedForm, requestedDate: e.target.value })} className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50" />
            <input type="time" required value={reschedForm.requestedStartTime} onChange={(e) => setReschedForm({ ...reschedForm, requestedStartTime: e.target.value })} className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50" />
            <input type="time" required value={reschedForm.requestedEndTime} onChange={(e) => setReschedForm({ ...reschedForm, requestedEndTime: e.target.value })} className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50" />
          </div>
          <textarea
            required
            rows={3}
            value={reschedForm.reason}
            onChange={(e) => setReschedForm({ ...reschedForm, reason: e.target.value })}
            placeholder="Reason for requesting a new time..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReschedTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">Close</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold">Submit Request</button>
          </div>
        </form>
      </Modal>

      {/* ADMIN DELETE / ARCHIVE MODAL */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete / Archive: ${deleteTarget?.title || ''}`}
        subtitle="Auditability protection prevents removing completed class history"
      >
        {deleteTarget && (
          <form onSubmit={handleDeleteOrArchive} className="space-y-4 text-xs">
            <div className="space-y-2">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="radio"
                  checked={deleteMode === 'archive'}
                  onChange={() => setDeleteMode('archive')}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold flex items-center gap-1"><Archive className="w-3.5 h-3.5 text-indigo-600" /> Archive Class (Recommended)</p>
                  <p className="text-slate-500">Hides from calendars while preserving all attendance, duration logs, and penalty records.</p>
                </div>
              </label>

              <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${canPermanentlyDelete(deleteTarget) ? 'border-rose-200 bg-rose-50/40' : 'border-slate-100 opacity-50 pointer-events-none'}`}>
                <input
                  type="radio"
                  disabled={!canPermanentlyDelete(deleteTarget)}
                  checked={deleteMode === 'permanent'}
                  onChange={() => setDeleteMode('permanent')}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold flex items-center gap-1 text-rose-700"><Trash2 className="w-3.5 h-3.5" /> Permanently Delete</p>
                  <p className="text-slate-500">
                    {canPermanentlyDelete(deleteTarget)
                      ? 'Only allowed for unstarted future scheduled classes with zero historical records.'
                      : 'Unavailable: Completed, started, or past classes cannot be permanently deleted.'}
                  </p>
                </div>
              </label>
            </div>

            <input
              placeholder="Reason for deletion / archiving (logged for audit)"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
            />

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold">
                {deleteMode === 'permanent' ? 'Confirm Permanent Delete' : 'Confirm Archive'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
