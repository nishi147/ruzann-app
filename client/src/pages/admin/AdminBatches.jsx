import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Eye, Users, BookOpen, GraduationCap, Calendar } from 'lucide-react';
import api from '../../api/axios';
import { DataTable, Modal, ConfirmationDialog, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const emptyForm = {
  name: '',
  code: '',
  program: '',
  courses: [],
  teachers: [],
  students: [],
  startDate: '',
  endDate: '',
  maxCapacity: 40,
  scheduleSummary: '',
  status: 'active',
};

export const AdminBatches = () => {
  const { showToast } = useToast();
  const [batches, setBatches] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [detailBatch, setDetailBatch] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    setLoading(true);
    try {
      const [bRes, pRes, cRes, tRes, sRes] = await Promise.all([
        api.get('/batches'),
        api.get('/courses/programs'),
        api.get('/courses'),
        api.get('/teachers'),
        api.get('/students', { params: { limit: 500 } }),
      ]);
      setBatches(bRes.data.batches || []);
      setPrograms(pRes.data.programs || []);
      setCourses(cRes.data.courses || []);
      setTeachers(tRes.data.teachers || []);
      setStudents(sRes.data.students || []);
    } catch (err) {
      showToast(err.message || 'Failed to load batches', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({
      name: b.name,
      code: b.code,
      program: b.program?._id || '',
      courses: (b.courses || []).map((c) => c._id),
      teachers: (b.teachers || []).map((t) => t._id),
      students: (b.students || []).map((s) => s._id),
      startDate: b.startDate ? b.startDate.slice(0, 10) : '',
      endDate: b.endDate ? b.endDate.slice(0, 10) : '',
      maxCapacity: b.maxCapacity || 40,
      scheduleSummary: b.scheduleSummary || '',
      status: b.status || 'active',
    });
    setModalOpen(true);
  };

  const toggleArr = (field, id) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(id) ? prev[field].filter((x) => x !== id) : [...prev[field], id],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/batches/${editing._id}`, form);
        showToast('Batch updated');
      } else {
        await api.post('/batches', form);
        showToast('Batch created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to save batch', 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/batches/${deleteTarget._id}`);
      showToast('Batch deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to delete batch', 'error');
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Batch',
      render: (r) => (
        <button onClick={() => setDetailBatch(r)} className="text-left group">
          <p className="font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 transition">{r.name}</p>
          <p className="text-xs font-mono text-slate-500">{r.code}</p>
        </button>
      ),
    },
    { key: 'program', header: 'Program', render: (r) => r.program?.name || '—' },
    { key: 'capacity', header: 'Students', render: (r) => `${r.students?.length || 0} / ${r.maxCapacity}` },
    { key: 'teachers', header: 'Teachers', render: (r) => (r.teachers || []).map((t) => t.name).join(', ') || '—' },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button onClick={() => setDetailBatch(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title="View Roster">
            <Eye className="w-4 h-4" />
          </button>
          <button onClick={() => openEdit(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600" title="Edit">
            <Edit2 className="w-4 h-4" />
          </button>
          <button onClick={() => setDeleteTarget(r)} className="p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600" title="Delete">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-lg">Batch Management</h2>
          <p className="text-xs text-slate-500">Organize cohorts, assign teachers, and enroll students</p>
        </div>
        <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> Create Batch
        </button>
      </div>

      {loading ? <LoadingSkeleton rows={4} /> : <DataTable columns={columns} data={batches} />}

      {/* Batch Roster & Info Modal */}
      <Modal
        open={Boolean(detailBatch)}
        onClose={() => setDetailBatch(null)}
        title={detailBatch?.name || 'Batch Information'}
        subtitle={detailBatch ? `${detailBatch.code} • ${detailBatch.program?.name || 'General'}` : undefined}
        maxWidth="max-w-2xl"
      >
        {detailBatch && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={detailBatch.status} />
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <Calendar className="w-3.5 h-3.5" />
                {new Date(detailBatch.startDate).toLocaleDateString()} – {new Date(detailBatch.endDate).toLocaleDateString()}
              </span>
              {detailBatch.scheduleSummary && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-medium">
                  {detailBatch.scheduleSummary}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-xs font-bold mb-2 flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5 text-indigo-600" /> Courses ({detailBatch.courses?.length || 0})</p>
                <div className="space-y-1.5">
                  {(detailBatch.courses || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No courses assigned.</p>
                  ) : (
                    detailBatch.courses.map((c) => (
                      <div key={c._id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold">
                        {c.title} <span className="text-slate-400 font-mono">({c.code})</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-bold mb-2 flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-violet-600" /> Teachers ({detailBatch.teachers?.length || 0})</p>
                <div className="space-y-1.5">
                  {(detailBatch.teachers || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No teachers assigned.</p>
                  ) : (
                    detailBatch.teachers.map((t) => (
                      <div key={t._id} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                        <p className="font-semibold">{t.name}</p>
                        <p className="text-[11px] text-slate-400">{t.email}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold mb-2 flex items-center gap-1.5"><GraduationCap className="w-3.5 h-3.5 text-emerald-600" /> Enrolled Students ({detailBatch.students?.length || 0} / {detailBatch.maxCapacity})</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {(detailBatch.students || []).length === 0 ? (
                  <p className="text-xs text-slate-400 col-span-2">No students enrolled in this batch.</p>
                ) : (
                  detailBatch.students.map((s) => (
                    <div key={s._id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                      <p className="font-semibold truncate">{s.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{s.email}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Batch' : 'Create Batch'} maxWidth="max-w-2xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Batch Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Code</label>
              <input required disabled={Boolean(editing)} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Program</label>
              <select value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select</option>
                {programs.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Start Date</label>
              <input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">End Date</label>
              <input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Capacity</label>
              <input type="number" min={1} value={form.maxCapacity} onChange={(e) => setForm({ ...form, maxCapacity: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Schedule Summary</label>
              <input placeholder="e.g., Mon / Wed / Fri • 5:00 PM – 6:30 PM" value={form.scheduleSummary} onChange={(e) => setForm({ ...form, scheduleSummary: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="upcoming">Upcoming</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Courses</label>
              <div className="max-h-28 overflow-y-auto space-y-1 border border-slate-200 dark:border-slate-700 rounded-xl p-2">
                {courses.map((c) => (
                  <label key={c._id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input type="checkbox" checked={form.courses.includes(c._id)} onChange={() => toggleArr('courses', c._id)} />
                    <span>{c.title}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Teachers</label>
              <div className="max-h-28 overflow-y-auto space-y-1 border border-slate-200 dark:border-slate-700 rounded-xl p-2">
                {teachers.map((t) => (
                  <label key={t._id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input type="checkbox" checked={form.teachers.includes(t._id)} onChange={() => toggleArr('teachers', t._id)} />
                    <span>{t.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Enrolled Students</label>
            <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 border border-slate-200 dark:border-slate-700 rounded-xl p-2">
              {students.map((s) => (
                <label key={s._id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={form.students.includes(s._id)} onChange={() => toggleArr('students', s._id)} />
                  <span className="truncate">{s.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Batch</button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        danger
        title="Delete Batch"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmText="Delete"
      />
    </div>
  );
};
