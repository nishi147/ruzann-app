import { useEffect, useState } from 'react';
import { Plus, Eye, Edit2, Trash2, CheckCircle, ExternalLink } from 'lucide-react';
import api from '../../api/axios';
import { DataTable, SearchBar, Modal, ConfirmationDialog, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const emptyAssignment = {
  title: '',
  description: '',
  instructions: '',
  course: '',
  batch: '',
  deadline: '',
  maxMarks: 100,
  allowLateSubmission: true,
  status: 'active',
};

export const AdminAssignments = () => {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('assignments');
  const [loading, setLoading] = useState(true);

  // Create / Edit assignment
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyAssignment);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Inspect & Evaluate submission
  const [selectedSub, setSelectedSub] = useState(null);
  const [evalForm, setEvalForm] = useState({ marks: 0, feedback: '', status: 'Evaluated', resubmissionRequested: false });

  // Inspect assignment details
  const [detailAssignment, setDetailAssignment] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [aRes, sRes, cRes, bRes] = await Promise.all([
        api.get('/assignments', { params: { search } }),
        api.get('/assignments/submissions/list'),
        api.get('/courses'),
        api.get('/batches'),
      ]);
      setAssignments(aRes.data.assignments || []);
      setSubmissions(sRes.data.submissions || []);
      setCourses(cRes.data.courses || []);
      setBatches(bRes.data.batches || []);
    } catch (err) {
      showToast(err.message || 'Failed to load assignments', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyAssignment);
    setModalOpen(true);
  };

  const openEdit = (a) => {
    setEditing(a);
    setForm({
      title: a.title || '',
      description: a.description || '',
      instructions: a.instructions || '',
      course: a.course?._id || '',
      batch: a.batch?._id || '',
      deadline: a.deadline ? a.deadline.slice(0, 10) : '',
      maxMarks: a.maxMarks || 100,
      allowLateSubmission: Boolean(a.allowLateSubmission),
      status: a.status || 'active',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/assignments/${editing._id}`, form);
        showToast('Assignment updated');
      } else {
        await api.post('/assignments', form);
        showToast('Assignment created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to save assignment', 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/assignments/${deleteTarget._id}`);
      showToast('Assignment deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to delete assignment', 'error');
    }
  };

  const openEvaluate = (sub) => {
    setSelectedSub(sub);
    setEvalForm({
      marks: sub.marks ?? 0,
      feedback: sub.feedback || '',
      status: sub.status === 'Pending' ? 'Evaluated' : sub.status || 'Evaluated',
      resubmissionRequested: Boolean(sub.resubmissionRequested),
    });
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/assignments/submissions/${selectedSub._id}/evaluate`, evalForm);
      showToast('Submission evaluated');
      setSelectedSub(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to evaluate submission', 'error');
    }
  };

  const filteredSubs = submissions.filter((s) =>
    !search ||
    (s.student?.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (s.assignment?.title || '').toLowerCase().includes(search.toLowerCase())
  );

  const assignmentCols = [
    {
      key: 'title',
      header: 'Assignment',
      render: (r) => (
        <button onClick={() => setDetailAssignment(r)} className="text-left font-semibold text-slate-900 dark:text-white hover:text-indigo-600">
          {r.title}
        </button>
      ),
    },
    { key: 'course', header: 'Course', render: (r) => r.course?.title || '—' },
    { key: 'batch', header: 'Batch', render: (r) => r.batch?.name || '—' },
    { key: 'teacher', header: 'Teacher', render: (r) => r.teacher?.name || '—' },
    { key: 'deadline', header: 'Deadline', render: (r) => new Date(r.deadline).toLocaleDateString() },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button onClick={() => setDetailAssignment(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600" title="View Info"><Eye className="w-4 h-4" /></button>
          <button onClick={() => openEdit(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600" title="Edit"><Edit2 className="w-4 h-4" /></button>
          <button onClick={() => setDeleteTarget(r)} className="p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600" title="Delete"><Trash2 className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  const submissionCols = [
    { key: 'student', header: 'Student', render: (r) => r.student?.name || '—' },
    { key: 'assignment', header: 'Assignment', render: (r) => r.assignment?.title || '—' },
    { key: 'submittedAt', header: 'Submitted', render: (r) => new Date(r.submittedAt).toLocaleDateString() },
    { key: 'marks', header: 'Marks', render: (r) => (typeof r.marks === 'number' ? `${r.marks}/${r.assignment?.maxMarks || 100}` : '—') },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Review',
      render: (r) => (
        <button onClick={() => openEvaluate(r)} className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1">
          <CheckCircle className="w-3.5 h-3.5" /> Inspect / Grade
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-2">
          <button onClick={() => setTab('assignments')} className={`px-4 py-2 rounded-xl text-sm font-semibold ${tab === 'assignments' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'}`}>
            All Assignments ({assignments.length})
          </button>
          <button onClick={() => setTab('submissions')} className={`px-4 py-2 rounded-xl text-sm font-semibold ${tab === 'submissions' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'}`}>
            Submissions ({submissions.length})
          </button>
        </div>
        <div className="flex gap-2 flex-1 sm:justify-end">
          <SearchBar value={search} onChange={setSearch} placeholder="Search..." className="max-w-xs w-full" />
          <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0">
            <Plus className="w-4 h-4" /> New Assignment
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : tab === 'assignments' ? (
        <DataTable columns={assignmentCols} data={assignments} />
      ) : (
        <DataTable columns={submissionCols} data={filteredSubs} />
      )}

      {/* Assignment Detail Modal */}
      <Modal
        open={Boolean(detailAssignment)}
        onClose={() => setDetailAssignment(null)}
        title={detailAssignment?.title || 'Assignment Details'}
        subtitle={detailAssignment ? `${detailAssignment.course?.title || ''} • ${detailAssignment.batch?.name || ''}` : undefined}
      >
        {detailAssignment && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <StatusBadge status={detailAssignment.status} />
              <span className="text-slate-500">Due: <strong>{new Date(detailAssignment.deadline).toLocaleDateString()}</strong></span>
              <span className="text-slate-500">Max Marks: <strong>{detailAssignment.maxMarks}</strong></span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-200">Description</p>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{detailAssignment.description}</p>
            </div>
            {detailAssignment.instructions && (
              <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 space-y-1">
                <p className="font-bold text-indigo-700 dark:text-indigo-300">Instructions</p>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{detailAssignment.instructions}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create / Edit Assignment Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Assignment' : 'Create Assignment'}>
        <form onSubmit={handleSave} className="space-y-4">
          <input required placeholder="Assignment Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select required value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
            <select required value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Batch</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <input type="date" required value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input type="number" min={1} required placeholder="Max Marks" value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: Number(e.target.value) })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="active">Active</option>
              <option value="closed">Closed</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <textarea required rows={3} placeholder="Description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <textarea rows={2} placeholder="Instructions (optional)" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={form.allowLateSubmission} onChange={(e) => setForm({ ...form, allowLateSubmission: e.target.checked })} />
            Allow late submissions
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save</button>
          </div>
        </form>
      </Modal>

      {/* Evaluate Submission Modal */}
      <Modal
        open={Boolean(selectedSub)}
        onClose={() => setSelectedSub(null)}
        title="Submission Review & Grading"
        subtitle={selectedSub ? `${selectedSub.student?.name} • ${selectedSub.assignment?.title}` : undefined}
      >
        {selectedSub && (
          <form onSubmit={handleEvaluate} className="space-y-4">
            {selectedSub.notes && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs">
                <p className="font-bold text-slate-500 mb-1">Student Notes</p>
                <p>{selectedSub.notes}</p>
              </div>
            )}
            {(selectedSub.files || []).length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-500">Submitted Files</p>
                {selectedSub.files.map((f, i) => (
                  <a key={i} href={f.url} target="_blank" rel="noreferrer" className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-indigo-600 hover:bg-slate-50">
                    <span className="truncate">{f.name || `Attachment ${i + 1}`}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Marks (out of {selectedSub.assignment?.maxMarks || 100})</label>
                <input type="number" min={0} max={selectedSub.assignment?.maxMarks || 100} value={evalForm.marks} onChange={(e) => setEvalForm({ ...evalForm, marks: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Status</label>
                <select value={evalForm.status} onChange={(e) => setEvalForm({ ...evalForm, status: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="Evaluated">Evaluated</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Submitted">Submitted</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Feedback</label>
              <textarea rows={3} value={evalForm.feedback} onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={evalForm.resubmissionRequested} onChange={(e) => setEvalForm({ ...evalForm, resubmissionRequested: e.target.checked })} />
              Request resubmission from student
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedSub(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Evaluation</button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        danger
        title="Delete Assignment"
        message={`Delete "${deleteTarget?.title}"?`}
        confirmText="Delete"
      />
    </div>
  );
};
