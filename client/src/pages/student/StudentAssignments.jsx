import { useEffect, useState } from 'react';
import { Download, Send, CheckCircle2, SlidersHorizontal, ChevronRight } from 'lucide-react';
import api from '../../api/axios';
import { Modal, FileUploader, StatusBadge, LoadingSkeleton, EmptyState, AssignmentCard, FilterDropdown } from '../../components/ui';
import { MobileAssignmentCard } from '../../components/mobile';
import { useToast } from '../../context/ToastContext';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Submitted', label: 'Submitted' },
  { value: 'Evaluated', label: 'Evaluated' },
  { value: 'Overdue', label: 'Overdue' },
];

export const StudentAssignments = () => {
  const { showToast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [files, setFiles] = useState([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/assignments');
      setAssignments(data.assignments || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openDetail = (a) => {
    setSelected(a);
    setFiles([]);
    setNotes(a.submission?.notes || '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('assignmentId', selected._id);
      fd.append('notes', notes);
      files.forEach((f) => fd.append('files', f));
      await api.post('/assignments/submissions', fd);
      showToast('Assignment submitted successfully!');
      setSelected(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = assignments.filter((a) => filter === 'all' || a.computedStatus === filter);
  const isPastDeadline = selected && new Date() > new Date(selected.deadline);
  const canSubmit = selected && (!isPastDeadline || selected.allowLateSubmission);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="font-display font-bold text-lg text-[#101828] dark:text-white">My Assignments</h2>
        <p className="text-xs text-slate-500">View instructions, submit solutions, check grades</p>
      </div>

      {/* Mobile filter pills */}
      <div className="lg:hidden flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition ${
              filter === f.value
                ? 'bg-[#583BFF] text-white'
                : 'bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Desktop filter */}
      <div className="hidden lg:flex items-center justify-between">
        <span className="text-xs text-slate-500">{filtered.length} assignments</span>
        <FilterDropdown
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'Pending', label: 'Pending' },
            { value: 'Submitted', label: 'Submitted' },
            { value: 'Under Review', label: 'Under Review' },
            { value: 'Evaluated', label: 'Evaluated' },
            { value: 'Overdue', label: 'Overdue' },
          ]}
        />
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No assignments found" description="Assignments from your teachers will appear here." />
      ) : (
        <>
          {/* Mobile list */}
          <div className="lg:hidden space-y-2.5">
            {filtered.map((a) => (
              <MobileAssignmentCard key={a._id} assignment={a} status={a.computedStatus} onOpen={openDetail} />
            ))}
          </div>
          {/* Desktop grid */}
          <div className="hidden lg:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((a) => (
              <AssignmentCard key={a._id} assignment={a} status={a.computedStatus} onOpen={openDetail} />
            ))}
          </div>
        </>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title} maxWidth="max-w-xl">
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#583BFF]">{selected.course?.title} • {selected.teacher?.name}</span>
              <StatusBadge status={selected.computedStatus} />
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-2 text-sm">
              <p>{selected.description}</p>
              {selected.instructions && <p className="text-xs text-slate-500"><strong>Instructions:</strong> {selected.instructions}</p>}
              <p className="text-xs text-slate-500">
                <strong>Deadline:</strong> {new Date(selected.deadline).toLocaleString()} • <strong>Max Marks:</strong> {selected.maxMarks}
              </p>
            </div>
            {(selected.attachments || []).length > 0 && (
              <div>
                <p className="text-xs font-bold mb-1.5">Reference Documents</p>
                <div className="flex flex-wrap gap-2">
                  {selected.attachments.map((att, i) => (
                    <a key={i} href={att.url} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-xl bg-[#F6F4FF] text-[#583BFF] text-xs font-semibold inline-flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" /> {att.name}
                    </a>
                  ))}
                </div>
              </div>
            )}
            {selected.submission?.status === 'Evaluated' && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1">
                <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Score: {selected.submission.marks} / {selected.maxMarks}
                </p>
                {selected.submission.feedback && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">Feedback: {selected.submission.feedback}</p>
                )}
              </div>
            )}
            {canSubmit ? (
              <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {selected.submission ? 'Update Submission' : 'Submit Your Work'}
                </p>
                <FileUploader files={files} onChange={setFiles} />
                <textarea rows={2} placeholder="Add submission notes (optional)..." value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-[#583BFF] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50">
                  <Send className="w-4 h-4" /> {submitting ? 'Uploading...' : 'Submit Assignment'}
                </button>
              </form>
            ) : (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 text-center">
                Deadline has passed and late submissions are not enabled.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
