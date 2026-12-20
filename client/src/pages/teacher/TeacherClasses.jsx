import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Play, Square, Users, Video, Clock, XCircle, AlertTriangle } from 'lucide-react';
import api from '../../api/axios';
import { ClassCard, Modal, FilterDropdown, LoadingSkeleton, EmptyState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const calcDurationMinutes = (start = '17:00', end = '18:00') => {
  const [sH, sM] = start.split(':').map(Number);
  const [eH, eM] = end.split(':').map(Number);
  if (!Number.isFinite(sH) || !Number.isFinite(eH)) return 60;
  let diff = (eH * 60 + eM) - (sH * 60 + sM);
  if (diff <= 0) diff += 24 * 60;
  return diff;
};

export const TeacherClasses = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [classes, setClasses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [courses, setCourses] = useState([]);
  const [livekitConfigured, setLivekitConfigured] = useState(true);
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [rosterBatch, setRosterBatch] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [form, setForm] = useState({
    title: '',
    subject: '',
    description: '',
    course: '',
    batch: '',
    classType: 'group',
    assignedStudent: '',
    date: '',
    startTime: '17:00',
    endTime: '18:00',
    scheduledDuration: 60,
    status: 'scheduled',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [clRes, bRes, cRes] = await Promise.all([
        api.get('/classes', { params: { status } }),
        api.get('/teachers/me/batches'),
        api.get('/courses'),
      ]);
      setClasses(clRes.data.classes || []);
      setLivekitConfigured(clRes.data.livekitConfigured !== false);
      setBatches(bRes.data.batches || []);
      setCourses(cRes.data.courses || []);
    } catch (err) {
      showToast(err.message || 'Failed to load classes', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [status]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      subject: '',
      description: '',
      course: '',
      batch: '',
      classType: 'group',
      assignedStudent: '',
      date: '',
      startTime: '17:00',
      endTime: '18:00',
      scheduledDuration: 60,
      status: 'scheduled',
    });
    setOpen(true);
  };

  const openEdit = (cl) => {
    setEditing(cl);
    setForm({
      title: cl.title,
      subject: cl.subject,
      description: cl.description || '',
      course: cl.course?._id || '',
      batch: cl.batch?._id || '',
      classType: cl.classType || cl.course?.classType || 'group',
      assignedStudent: cl.assignedStudent?._id || cl.assignedStudent || '',
      date: cl.date ? cl.date.slice(0, 10) : '',
      startTime: cl.startTime,
      endTime: cl.endTime,
      scheduledDuration: cl.scheduledDuration || calcDurationMinutes(cl.startTime, cl.endTime),
      status: cl.status,
    });
    setOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/classes/${editing._id}`, form);
        showToast('Class updated');
      } else {
        await api.post('/classes', form);
        showToast('Class scheduled with integrated classroom room ID');
      }
      setOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleStartLive = async (cl) => {
    try {
      await api.post(`/classes/${cl._id}/start`);
      showToast('Live classroom started!');
      navigate(`/classroom/${cl._id}`);
    } catch (err) {
      showToast(err.message || 'Unable to start classroom', 'error');
      navigate(`/classroom/${cl._id}`);
    }
  };

  const handleEndLive = async (cl) => {
    try {
      await api.post(`/classes/${cl._id}/end`);
      showToast('Class ended & performance report generated');
      load();
    } catch (err) {
      showToast(err.message || 'Failed to end class', 'error');
    }
  };

  const viewStudents = (cl) => {
    const b = batches.find((batch) => batch._id === (cl.batch?._id || cl.batch));
    setRosterBatch(b || { name: cl.batch?.name || 'Batch', students: [] });
  };

  const getHoursUntilClass = (cl) => {
    if (!cl) return 0;
    const base = cl.scheduledStart
      ? new Date(cl.scheduledStart)
      : new Date(`${String(cl.date).slice(0, 10)}T${cl.startTime || '17:00'}:00`);
    return Math.round(((base.getTime() - Date.now()) / 3600000) * 10) / 10;
  };

  const confirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    try {
      const { data } = await api.post(`/classes/${cancelTarget._id}/cancel`, { reason: cancelReason });
      const cType = data?.classSession?.cancellationType;
      showToast(
        cType === 'late'
          ? 'Late cancellation recorded (< 4h notice). Flagged for Super Admin review.'
          : 'Class cancelled with sufficient notice (no penalty).'
      );
      setCancelTarget(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to cancel class', 'error');
    }
  };

  const selectedCourseObj = courses.find((c) => c._id === form.course);
  const resolvedClassType = selectedCourseObj?.classType || form.classType || 'group';
  const selectedBatchStudents = batches.find((b) => b._id === form.batch)?.students || [];

  return (
    <div className="space-y-5">
      {!livekitConfigured && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-800 dark:text-amber-200">
          <strong>LiveKit Classroom Notice:</strong> LiveKit server credentials (<code>LIVEKIT_URL</code>, <code>LIVEKIT_API_KEY</code>, <code>LIVEKIT_API_SECRET</code>) are not configured yet. Scheduling works, and video classrooms will activate once credentials are configured.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterDropdown
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All Classes' },
            { value: 'scheduled', label: 'Scheduled' },
            { value: 'live', label: 'Live' },
            { value: 'completed', label: 'Completed' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/teacher/class-performance')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            My Class Performance
          </button>
          <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
            <Plus className="w-4 h-4" /> Schedule Class
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : classes.length === 0 ? (
        <EmptyState title="No classes scheduled" description="Schedule your first live class session." />
      ) : (
        <div className="space-y-3">
          {classes.map((cl) => (
            <div key={cl._id} className="space-y-2">
              <ClassCard session={cl} onAction={openEdit} actionLabel="Edit" />
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
                <div className="flex items-center gap-3 text-slate-500">
                  {cl.livekitRoomId && (
                    <span className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                      Room: {cl.livekitRoomId}
                    </span>
                  )}
                  {cl.status === 'completed' && (
                    <span className="inline-flex items-center gap-1 font-semibold text-indigo-600">
                      <Clock className="w-3.5 h-3.5" />
                      Connected: {cl.actualTeacherDuration || 0}/{cl.scheduledDuration || 60} mins ({cl.completionPercentage ?? 0}%)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => viewStudents(cl)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1"
                  >
                    <Users className="w-3.5 h-3.5" /> Students ({cl.batch?.students?.length || 0})
                  </button>
                  {cl.status === 'scheduled' && (
                    <>
                      <button
                        onClick={() => handleStartLive(cl)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> Start Class
                      </button>
                      <button
                        onClick={() => {
                          setCancelTarget(cl);
                          setCancelReason('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 font-semibold inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel Class
                      </button>
                    </>
                  )}
                  {cl.status === 'live' && (
                    <>
                      <button
                        onClick={() => navigate(`/classroom/${cl._id}`)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Video className="w-3.5 h-3.5" /> Open Classroom
                      </button>
                      <button
                        onClick={() => handleEndLive(cl)}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" /> End Class
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Schedule / Update Class Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Update Class Session' : 'Schedule Integrated Live Class'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Class Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <textarea rows={2} placeholder="Class description / agenda" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              required
              value={form.course}
              onChange={(e) => {
                const cObj = courses.find((c) => c._id === e.target.value);
                setForm({
                  ...form,
                  course: e.target.value,
                  classType: cObj?.classType || form.classType,
                  assignedStudent: cObj?.classType === 'one_to_one' ? form.assignedStudent : '',
                });
              }}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title} ({c.classType === 'one_to_one' ? '1:1' : 'Group'})</option>)}
            </select>
            <select required value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value, assignedStudent: '' })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Batch</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </div>
          {resolvedClassType === 'one_to_one' && (
            <div className="p-3 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 space-y-1.5">
              <label className="block text-xs font-semibold text-violet-800 dark:text-violet-300">
                1:1 Personal Student (Only assigned student can join)
              </label>
              <select
                required
                value={form.assignedStudent}
                onChange={(e) => setForm({ ...form, assignedStudent: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-violet-200 dark:border-violet-700 bg-white dark:bg-slate-900"
              >
                <option value="">Select Enrolled Student</option>
                {selectedBatchStudents.map((s) => (
                  <option key={s._id} value={s._id}>{s.name} ({s.email})</option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[11px] font-semibold mb-1">Date</label>
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Start Time</label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => {
                  const s = e.target.value;
                  setForm({ ...form, startTime: s, scheduledDuration: calcDurationMinutes(s, form.endTime) });
                }}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">End Time</label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => {
                  const en = e.target.value;
                  setForm({ ...form, endTime: en, scheduledDuration: calcDurationMinutes(form.startTime, en) });
                }}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Duration (mins)</label>
              <input type="number" min={5} required value={form.scheduledDuration} onChange={(e) => setForm({ ...form, scheduledDuration: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          {editing && (
            <div>
              <label className="block text-[11px] font-semibold mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="scheduled">Scheduled</option>
                <option value="live">Live</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-1.5">
              <Edit2 className="w-3.5 h-3.5" /> Save Class
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Class Policy Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel Class: ${cancelTarget?.title || ''}`}
        subtitle="Notice window is evaluated automatically against Super Admin policy"
      >
        {cancelTarget && (
          <form onSubmit={confirmCancel} className="space-y-4">
            <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              getHoursUntilClass(cancelTarget) >= 4
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 text-emerald-800 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 text-amber-800 dark:text-amber-200'
            }`}>
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Remaining notice: {getHoursUntilClass(cancelTarget)} hours before scheduled start
                </p>
                <p className="mt-0.5">
                  {getHoursUntilClass(cancelTarget) >= 4
                    ? 'Early Cancellation (4+ hours): Marked as early cancellation with no automatic fine.'
                    : 'Late Cancellation (< 4 hours): Flagged for Super Admin penalty review. No automatic fine is deducted without Super Admin approval.'}
                </p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason for Cancellation (Required)</label>
              <textarea
                required
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="State valid reason (health emergency, connectivity issue, rescheduled, etc.)"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Keep Class</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold inline-flex items-center gap-1.5">
                <XCircle className="w-4 h-4" /> Confirm Cancellation
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Batch Enrolled Students Modal */}
      <Modal
        open={Boolean(rosterBatch)}
        onClose={() => setRosterBatch(null)}
        title={`Enrolled Students — ${rosterBatch?.name || ''}`}
      >
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {(rosterBatch?.students || []).length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No enrolled students found in this batch.</p>
          ) : (
            rosterBatch.students.map((stu) => (
              <div key={stu._id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs flex justify-between">
                <span className="font-semibold">{stu.name}</span>
                <span className="text-slate-400">{stu.email}</span>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
};
