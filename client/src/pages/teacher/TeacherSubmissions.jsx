import { useEffect, useState } from 'react';
import { Download, CheckCircle2 } from 'lucide-react';
import api from '../../api/axios';
import { DataTable, Modal, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const TeacherSubmissions = () => {
  const { showToast } = useToast();
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [evalForm, setEvalForm] = useState({ marks: '', feedback: '', resubmissionRequested: false });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/assignments/submissions/list');
      setSubmissions(data.submissions || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openEval = (sub) => {
    setSelected(sub);
    setEvalForm({
      marks: sub.marks ?? '',
      feedback: sub.feedback || '',
      resubmissionRequested: Boolean(sub.resubmissionRequested),
    });
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/assignments/submissions/${selected._id}/evaluate`, evalForm);
      showToast('Submission evaluated');
      setSelected(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const columns = [
    { key: 'student', header: 'Student', render: (r) => r.student?.name || '—' },
    { key: 'assignment', header: 'Assignment', render: (r) => r.assignment?.title || '—' },
    { key: 'date', header: 'Submitted', render: (r) => new Date(r.submittedAt).toLocaleString() },
    {
      key: 'files',
      header: 'Files',
      render: (r) =>
        (r.files || []).length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {r.files.map((f, i) => (
              <a key={i} href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline">
                <Download className="w-3 h-3" /> {f.name}
              </a>
            ))}
          </div>
        ) : (
          'Notes only'
        ),
    },
    { key: 'marks', header: 'Marks', render: (r) => (typeof r.marks === 'number' ? `${r.marks}/${r.assignment?.maxMarks || 100}` : '—') },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'action',
      header: 'Evaluate',
      render: (r) => (
        <button onClick={() => openEval(r)} className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> Grade
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-lg">Assignment Submissions</h2>
        <p className="text-xs text-slate-500">Review student work, assign marks, and provide feedback</p>
      </div>

      {loading ? <LoadingSkeleton rows={4} /> : <DataTable columns={columns} data={submissions} />}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Evaluate: ${selected?.student?.name || ''}`}>
        <form onSubmit={handleEvaluate} className="space-y-4">
          {selected?.notes && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs">
              <p className="font-bold mb-1">Student Notes:</p>
              <p>{selected.notes}</p>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Marks (Max {selected?.assignment?.maxMarks || 100})</label>
            <input type="number" min={0} max={selected?.assignment?.maxMarks || 100} required={!evalForm.resubmissionRequested} value={evalForm.marks} onChange={(e) => setEvalForm({ ...evalForm, marks: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Written Feedback</label>
            <textarea rows={3} value={evalForm.feedback} onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={evalForm.resubmissionRequested} onChange={(e) => setEvalForm({ ...evalForm, resubmissionRequested: e.target.checked })} />
            Request resubmission from student
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSelected(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Submit Evaluation</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
