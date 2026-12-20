import { useEffect, useState } from 'react';
import { Plus, Trash2, Archive } from 'lucide-react';
import api from '../../api/axios';
import { AssignmentCard, Modal, FileUploader, LoadingSkeleton, EmptyState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const TeacherAssignments = () => {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [batches, setBatches] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [files, setFiles] = useState([]);
  const [form, setForm] = useState({ title: '', description: '', instructions: '', course: '', batch: '', deadline: '', maxMarks: 100, allowLateSubmission: false });

  const load = async () => {
    setLoading(true);
    try {
      const [aRes, bRes, cRes] = await Promise.all([
        api.get('/assignments'),
        api.get('/teachers/me/batches'),
        api.get('/courses'),
      ]);
      setAssignments(aRes.data.assignments || []);
      setBatches(bRes.data.batches || []);
      setCourses(cRes.data.courses || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setFiles([]);
    setForm({ title: '', description: '', instructions: '', course: '', batch: '', deadline: '', maxMarks: 100, allowLateSubmission: false });
    setOpen(true);
  };

  const openEdit = (a) => {
    setEditing(a);
    setFiles([]);
    setForm({
      title: a.title,
      description: a.description,
      instructions: a.instructions || '',
      course: a.course?._id || '',
      batch: a.batch?._id || '',
      deadline: a.deadline ? a.deadline.slice(0, 10) : '',
      maxMarks: a.maxMarks || 100,
      allowLateSubmission: Boolean(a.allowLateSubmission),
    });
    setOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      files.forEach((f) => fd.append('attachments', f));

      if (editing) {
        await api.put(`/assignments/${editing._id}`, fd);
        showToast('Assignment updated');
      } else {
        await api.post('/assignments', fd);
        showToast('Assignment published');
      }
      setOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleArchive = async (id) => {
    await api.put(`/assignments/${id}`, { status: 'archived' });
    showToast('Assignment archived');
    load();
  };

  const handleDelete = async (id) => {
    await api.delete(`/assignments/${id}`);
    showToast('Assignment deleted');
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-lg">Assignment Management</h2>
          <p className="text-xs text-slate-500">Create, edit, and attach reference materials for your batches</p>
        </div>
        <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> Create Assignment
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : assignments.length === 0 ? (
        <EmptyState title="No assignments yet" description="Create your first assignment for students." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assignments.map((a) => (
            <div key={a._id} className="relative">
              <AssignmentCard assignment={a} status={a.status} onOpen={openEdit} />
              <div className="flex gap-1.5 mt-2 justify-end">
                <button onClick={() => handleArchive(a._id)} className="text-xs font-semibold text-amber-600 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-amber-50">
                  <Archive className="w-3.5 h-3.5" /> Archive
                </button>
                <button onClick={() => handleDelete(a._id)} className="text-xs font-semibold text-rose-600 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-rose-50">
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Assignment' : 'Create Assignment'}>
        <form onSubmit={handleSave} className="space-y-4">
          <input required placeholder="Assignment Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <textarea required rows={3} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <textarea rows={2} placeholder="Submission Instructions" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="grid grid-cols-2 gap-3">
            <select required value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
            <select required value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Batch</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Deadline</label>
              <input type="date" required value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Max Marks</label>
              <input type="number" required value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={form.allowLateSubmission} onChange={(e) => setForm({ ...form, allowLateSubmission: e.target.checked })} />
            Allow late submissions after deadline
          </label>
          <FileUploader files={files} onChange={setFiles} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Assignment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
