import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Edit2, CheckSquare, Activity, XCircle, AlertTriangle, Calendar, Archive } from 'lucide-react';
import api from '../../api/axios';
import { ClassCard, SearchBar, FilterDropdown, Modal, LoadingSkeleton, EmptyState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const emptyForm = {
  title: '',
  subject: '',
  course: '',
  batch: '',
  teacher: '',
  classType: 'group',
  assignedStudent: '',
  date: '',
  startTime: '17:00',
  endTime: '18:00',
  scheduledDuration: 60,
  status: 'scheduled',
};

export const AdminClasses = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteMode, setDeleteMode] = useState('archive');
  const [deleteReason, setDeleteReason] = useState('');

  // Attendance view/mark modal
  const [attModalSession, setAttModalSession] = useState(null);
  const [attRecords, setAttRecords] = useState([]);
  const [attLoading, setAttLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [clRes, cRes, bRes, tRes] = await Promise.all([
        api.get('/classes', { params: { search, status } }),
        api.get('/courses'),
        api.get('/batches'),
        api.get('/teachers'),
      ]);
      setClasses(clRes.data.classes || []);
      setCourses(cRes.data.courses || []);
      setBatches(bRes.data.batches || []);
      setTeachers(tRes.data.teachers || []);
    } catch (err) {
      showToast(err.message || 'Failed to load classes', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, status]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (cl) => {
    setEditing(cl);
    setForm({
      title: cl.title || '',
      subject: cl.subject || '',
      course: cl.course?._id || '',
      batch: cl.batch?._id || '',
      teacher: cl.teacher?._id || '',
      classType: cl.classType || cl.course?.classType || 'group',
      assignedStudent: cl.assignedStudent?._id || cl.assignedStudent || '',
      date: cl.date ? cl.date.slice(0, 10) : '',
      startTime: cl.startTime || '17:00',
      endTime: cl.endTime || '18:00',
      scheduledDuration: cl.scheduledDuration || 60,
      status: cl.status || 'scheduled',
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
        showToast('Class scheduled');
      }
      setOpen(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to save class', 'error');
    }
  };

  const handleCancel = (session) => {
    setCancelTarget(session);
    setCancelReason('');
  };

  const confirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    try {
      await api.post(`/classes/${cancelTarget._id}/cancel`, { reason: cancelReason || 'Cancelled by Super Admin' });
      showToast('Class cancelled and notifications dispatched');
      setCancelTarget(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to cancel class', 'error');
    }
  };

  const selectedCourseObj = courses.find((c) => c._id === form.course);
  const resolvedClassType = selectedCourseObj?.classType || form.classType || 'group';
  const selectedBatchStudents = batches.find((b) => b._id === form.batch)?.students || [];

  const canPermDelete = (cl) => {
    if (!cl || ['completed', 'live'].includes(cl.status) || cl.actualStart) return false;
    const sched = cl.scheduledStart ? new Date(cl.scheduledStart) : new Date(cl.date);
    return sched.getTime() > Date.now();
  };

  const handleDelete = (cl) => {
    setDeleteTarget(cl);
    setDeleteMode('archive');
    setDeleteReason('');
  };

  const confirmDelete = async (e) => {
    e.preventDefault();
    if (!deleteTarget) return;
    try {
      await api.delete(`/classes/${deleteTarget._id}`, {
        params: { mode: deleteMode, reason: deleteReason },
      });
      showToast(deleteMode === 'permanent' ? 'Future class permanently deleted' : 'Class archived cleanly');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to delete class', 'error');
    }
  };

  const openAttendance = async (session) => {
    setAttModalSession(session);
    setAttLoading(true);
    try {
      const [attRes, batchObj] = await Promise.all([
        api.get('/attendance', { params: { classSessionId: session._id } }),
        Promise.resolve(batches.find((b) => b._id === (session.batch?._id || session.batch))),
      ]);
      const existing = attRes.data.attendance?.[0];
      const existingMap = new Map((existing?.records || []).map((r) => [String(r.student?._id || r.student), r]));
      const roster = batchObj?.students || [];
      const merged = roster.map((stu) => {
        const rec = existingMap.get(String(stu._id));
        return {
          student: stu._id,
          name: stu.name,
          email: stu.email,
          status: rec?.status || 'present',
          remarks: rec?.remarks || '',
        };
      });
      setAttRecords(merged);
    } catch (err) {
      showToast(err.message || 'Failed to load attendance', 'error');
      setAttModalSession(null);
    } finally {
      setAttLoading(false);
    }
  };

  const saveAttendance = async (e) => {
    e.preventDefault();
    try {
      await api.post('/attendance', {
        classSessionId: attModalSession._id,
        records: attRecords.map((r) => ({ student: r.student, status: r.status, remarks: r.remarks })),
      });
      showToast('Attendance saved');
      setAttModalSession(null);
    } catch (err) {
      showToast(err.message || 'Failed to save attendance', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 gap-3 max-w-xl">
          <SearchBar value={search} onChange={setSearch} placeholder="Search classes..." className="flex-1" />
          <FilterDropdown
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All' },
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'live', label: 'Live' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/admin/calendar')} className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#583BFF]" /> Calendar View
          </button>
          <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
            <Plus className="w-4 h-4" /> Schedule Class
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : classes.length === 0 ? (
        <EmptyState title="No classes found" description="Schedule a class session to get started." />
      ) : (
        <div className="space-y-3">
          {classes.map((cl) => (
            <div key={cl._id} className="space-y-2">
              <ClassCard
                session={cl}
                onAction={cl.status !== 'cancelled' ? handleCancel : undefined}
                actionLabel="Cancel Class"
              />
              <div className="flex flex-wrap items-center justify-end gap-2 px-1">
                <button onClick={() => navigate(`/admin/monitoring?classId=${cl._id}`)} className="px-3 py-1.5 rounded-xl bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 text-xs font-semibold inline-flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" /> Duration Report
                </button>
                <button onClick={() => openAttendance(cl)} className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5">
                  <CheckSquare className="w-3.5 h-3.5" /> Attendance
                </button>
                <button onClick={() => openEdit(cl)} className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5">
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button onClick={() => handleDelete(cl)} className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-semibold inline-flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5" /> Delete / Archive
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Schedule / Edit Class Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Class Session' : 'Schedule New Class'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Class Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
              <option value="">Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title} ({c.classType === 'one_to_one' ? '1:1' : 'Group'})</option>)}
            </select>
            <select required value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value, assignedStudent: '' })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Batch</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
            <select required value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Teacher</option>
              {teachers.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </div>
          {resolvedClassType === 'one_to_one' && (
            <div className="p-3 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 space-y-1.5">
              <label className="block text-xs font-semibold text-violet-800 dark:text-violet-300">
                1:1 Personal Student (Required for 1:1 Course)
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
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="number" min={5} required placeholder="Duration (min)" value={form.scheduledDuration} onChange={(e) => setForm({ ...form, scheduledDuration: Number(e.target.value) })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="scheduled">Scheduled</option>
              <option value="live">Live</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">{editing ? 'Save Changes' : 'Schedule'}</button>
          </div>
        </form>
      </Modal>

      {/* Delete / Archive Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete / Archive: ${deleteTarget?.title || ''}`}
        subtitle="Completed classes and historical tracking records remain protected"
      >
        {deleteTarget && (
          <form onSubmit={confirmDelete} className="space-y-4 text-xs">
            <div className="space-y-2">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input type="radio" checked={deleteMode === 'archive'} onChange={() => setDeleteMode('archive')} className="mt-0.5" />
                <div>
                  <p className="font-bold flex items-center gap-1"><Archive className="w-3.5 h-3.5 text-indigo-600" /> Archive Class (Preserves History)</p>
                  <p className="text-slate-500">Removes from active schedules while retaining attendance, duration logs &amp; penalties.</p>
                </div>
              </label>
              <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${canPermDelete(deleteTarget) ? 'border-rose-200 bg-rose-50/40' : 'border-slate-100 opacity-50 pointer-events-none'}`}>
                <input type="radio" disabled={!canPermDelete(deleteTarget)} checked={deleteMode === 'permanent'} onChange={() => setDeleteMode('permanent')} className="mt-0.5" />
                <div>
                  <p className="font-bold flex items-center gap-1 text-rose-700"><Trash2 className="w-3.5 h-3.5" /> Permanently Delete Future Class</p>
                  <p className="text-slate-500">
                    {canPermDelete(deleteTarget)
                      ? 'Allowed only for future scheduled classes with no recorded history.'
                      : 'Blocked: Completed, live, or past sessions cannot be permanently deleted.'}
                  </p>
                </div>
              </label>
            </div>
            <input
              placeholder="Audit reason (optional)"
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

      {/* Cancel Class Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel Class: ${cancelTarget?.title || ''}`}
        subtitle="Students and teacher will receive immediate portal and WhatsApp alerts."
      >
        <form onSubmit={confirmCancel} className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>The cancellation notice period and status will be recorded on the session audit log.</span>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Cancellation Reason</label>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Explain why this class is being cancelled..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Keep Class</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold inline-flex items-center gap-1.5">
              <XCircle className="w-4 h-4" /> Confirm Cancel
            </button>
          </div>
        </form>
      </Modal>

      {/* Attendance Modal */}
      <Modal
        open={Boolean(attModalSession)}
        onClose={() => setAttModalSession(null)}
        title={`Attendance: ${attModalSession?.title || ''}`}
        subtitle={attModalSession ? `${attModalSession.batch?.name || ''} • ${new Date(attModalSession.date).toLocaleDateString()}` : undefined}
        maxWidth="max-w-2xl"
      >
        {attLoading ? (
          <LoadingSkeleton rows={4} />
        ) : attRecords.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No students enrolled in this class batch yet.</p>
        ) : (
          <form onSubmit={saveAttendance} className="space-y-4">
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {attRecords.map((rec, idx) => (
                <div key={rec.student} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{rec.name}</p>
                    <p className="text-[11px] text-slate-400">{rec.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {['present', 'late', 'absent'].map((st) => (
                      <button
                        type="button"
                        key={st}
                        onClick={() => {
                          const next = [...attRecords];
                          next[idx] = { ...next[idx], status: st };
                          setAttRecords(next);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                          rec.status === st
                            ? st === 'present'
                              ? 'bg-emerald-600 text-white'
                              : st === 'late'
                              ? 'bg-amber-500 text-white'
                              : 'bg-rose-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAttModalSession(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Close</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Attendance</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
