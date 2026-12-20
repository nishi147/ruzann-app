import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Globe,
  Archive,
  Trash2,
  Eye,
  Download,
  Edit2,
  FileText,
  Clock,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, StatCard, StatusBadge, Modal, LoadingSkeleton, EmptyState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const STATUS_TABS = [
  { id: 'pending_approval', label: 'Pending Approval' },
  { id: 'approved', label: 'Approved' },
  { id: 'published', label: 'Published' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'archived', label: 'Archived' },
  { id: 'draft', label: 'Drafts' },
  { id: 'all', label: 'All' },
];

export const AdminMaterials = () => {
  const { showToast } = useToast();
  const [materials, setMaterials] = useState([]);
  const [counts, setCounts] = useState({});
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('pending_approval');
  const [courseFilter, setCourseFilter] = useState('');
  const [search, setSearch] = useState('');

  // Reject / Corrections modal
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectAction, setRejectAction] = useState('reject');

  // Edit metadata modal
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', subject: '', topic: '', description: '', tags: '' });

  // Publish modal (choose batches)
  const [publishModal, setPublishModal] = useState(null);
  const [selectedBatches, setSelectedBatches] = useState([]);

  // Admin direct upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    course: '',
    batch: '',
    subject: '',
    topic: '',
    title: '',
    description: '',
    tags: '',
    publishImmediately: true,
  });
  const [uploadFile, setUploadFile] = useState(null);

  // Preview modal
  const [preview, setPreview] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [mRes, cRes, bRes] = await Promise.all([
        api.get('/materials', {
          params: {
            status: statusFilter,
            courseId: courseFilter || undefined,
            search: search || undefined,
          },
        }),
        api.get('/courses'),
        api.get('/batches'),
      ]);
      setMaterials(mRes.data.materials || []);
      setCounts(mRes.data.counts || {});
      setCourses(cRes.data.courses || []);
      setBatches(bRes.data.batches || []);
    } catch (err) {
      showToast(err.message || 'Failed to load materials', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, courseFilter, search]);

  const handleReviewAction = async (id, action, extra = {}) => {
    try {
      await api.post(`/materials/${id}/review`, { action, ...extra });
      showToast(`Material ${action.replace(/_/g, ' ')} completed`);
      setRejectModal(null);
      setPublishModal(null);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Review action failed', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Permanently remove this study material and file?')) return;
    try {
      await api.delete(`/materials/${id}`);
      showToast('Material deleted');
      load();
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/materials/${editing._id}`, editForm);
      showToast('Material metadata updated');
      setEditing(null);
      load();
    } catch (err) {
      showToast(err.message || 'Update failed', 'error');
    }
  };

  const handleAdminUpload = async (e) => {
    e.preventDefault();
    if (!uploadForm.course || !uploadFile) {
      return showToast('Course and document file are required.', 'error');
    }
    try {
      const fd = new FormData();
      Object.entries(uploadForm).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, String(v));
      });
      fd.append('file', uploadFile);
      await api.post('/materials', fd);
      showToast('Study material uploaded');
      setUploadOpen(false);
      setUploadFile(null);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Upload failed', 'error');
    }
  };

  const handleOpenFile = async (mat, isDownload = false) => {
    try {
      const res = await api.get(`/materials/${mat._id}/file`, {
        params: isDownload ? { download: 1 } : {},
        responseType: 'blob',
      });
      if (res.data.type?.includes('application/json')) {
        const parsed = JSON.parse(await res.data.text());
        if (parsed.externalUrl) {
          window.open(parsed.externalUrl, '_blank', 'noopener,noreferrer');
          return;
        }
      }
      const url = URL.createObjectURL(res.data);
      if (isDownload) {
        const a = document.createElement('a');
        a.href = url;
        a.download = mat.fileName || `${mat.title}.${mat.fileType || 'pdf'}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      } else {
        setPreview({
          title: mat.title,
          url,
          fileType: mat.fileType,
          mimeType: res.data.type,
        });
      }
    } catch (err) {
      showToast(err.message || 'Unable to access file', 'error');
    }
  };

  if (loading && materials.length === 0) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#101828] dark:text-white">Study Material Approval Center</h2>
          <p className="text-xs text-slate-500">
            Review teacher submissions before students can view or download materials.
          </p>
        </div>
        <button
          onClick={() => setUploadOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#583BFF] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" /> Upload Material
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard title="Pending Approval" value={counts.pending_approval || 0} icon={Clock} color="amber" />
        <StatCard title="Approved (Queue)" value={counts.approved || 0} icon={CheckCircle2} color="indigo" />
        <StatCard title="Published Live" value={counts.published || 0} icon={Globe} color="emerald" />
        <StatCard title="Rejected" value={counts.rejected || 0} icon={AlertTriangle} color="rose" />
      </div>

      <DashboardCard>
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {STATUS_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setStatusFilter(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                  statusFilter === t.id ? 'bg-[#583BFF] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                }`}
              >
                {t.label}
                {t.id !== 'all' && counts[t.id] ? ` (${counts[t.id]})` : ''}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, subject, topic, or tags..."
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">All Courses</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
          </div>

          {materials.length === 0 ? (
            <EmptyState title="No materials in this queue" description="Switch status tabs or wait for teacher submissions." />
          ) : (
            <div className="space-y-3">
              {materials.map((m) => (
                <div key={m._id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={m.status} />
                        <span className="font-bold text-[#583BFF]">{m.course?.title}</span>
                        {m.batch?.name && <span className="text-slate-400">• Batch: {m.batch.name}</span>}
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 uppercase text-[10px] font-bold">
                          {m.fileType} ({Math.max(1, Math.round((m.fileSize || 0) / 1024))} KB)
                        </span>
                      </div>
                      <h4 className="font-display font-bold text-sm text-[#101828] dark:text-white">{m.title}</h4>
                      <p className="text-slate-500">
                        Uploaded by <strong>{m.uploadedBy?.name || 'Teacher'}</strong> • Subject: <strong>{m.subject}</strong>
                        {m.topic ? ` • Topic: ${m.topic}` : ''} • {new Date(m.createdAt).toLocaleString()}
                      </p>
                      {m.description && <p className="text-slate-600 dark:text-slate-300">{m.description}</p>}
                      {m.rejectionReason && (
                        <p className="text-rose-600 font-semibold">Rejection/Correction Feedback: {m.rejectionReason}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button onClick={() => handleOpenFile(m, false)} className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      <button onClick={() => handleOpenFile(m, true)} className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1">
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                      <button
                        onClick={() => {
                          setEditing(m);
                          setEditForm({
                            title: m.title || '',
                            subject: m.subject || '',
                            topic: m.topic || '',
                            description: m.description || '',
                            tags: (m.tags || []).join(', '),
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 font-semibold inline-flex items-center gap-1"
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Edit
                      </button>

                      {['pending_approval', 'rejected', 'draft'].includes(m.status) && (
                        <button
                          onClick={() => handleReviewAction(m._id, 'approve')}
                          className="px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                      )}

                      {['pending_approval', 'approved'].includes(m.status) && (
                        <button
                          onClick={() => {
                            setPublishModal(m);
                            setSelectedBatches((m.publishedBatches || []).map((b) => b._id || b));
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <Globe className="w-3.5 h-3.5" /> {m.status === 'approved' ? 'Publish' : 'Approve & Publish'}
                        </button>
                      )}

                      {m.status !== 'rejected' && m.status !== 'archived' && (
                        <button
                          onClick={() => {
                            setRejectModal(m);
                            setRejectAction('reject');
                            setRejectReason('');
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 font-semibold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      )}

                      {m.status !== 'archived' && (
                        <button
                          onClick={() => handleReviewAction(m._id, 'archive')}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-600 font-semibold inline-flex items-center gap-1"
                        >
                          <Archive className="w-3.5 h-3.5" /> Archive
                        </button>
                      )}

                      <button onClick={() => handleDelete(m._id)} className="p-1.5 rounded-xl bg-rose-50 text-rose-600" title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DashboardCard>

      {/* Reject / Request Corrections Modal */}
      <Modal
        open={Boolean(rejectModal)}
        onClose={() => setRejectModal(null)}
        title={`Review Feedback: ${rejectModal?.title || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleReviewAction(rejectModal._id, rejectAction, { rejectionReason: rejectReason });
          }}
          className="space-y-4 text-xs"
        >
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setRejectAction('reject')}
              className={`flex-1 py-2 rounded-xl font-semibold border ${rejectAction === 'reject' ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-200'}`}
            >
              Reject Submission
            </button>
            <button
              type="button"
              onClick={() => setRejectAction('request_corrections')}
              className={`flex-1 py-2 rounded-xl font-semibold border ${rejectAction === 'request_corrections' ? 'bg-amber-600 text-white border-amber-600' : 'border-slate-200'}`}
            >
              Request Corrections
            </button>
          </div>
          <textarea
            required
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Mandatory feedback / reason shown to teacher..."
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRejectModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold">Submit Decision</button>
          </div>
        </form>
      </Modal>

      {/* Publish to Selected Batches Modal */}
      <Modal
        open={Boolean(publishModal)}
        onClose={() => setPublishModal(null)}
        title={`Publish Material: ${publishModal?.title || ''}`}
        subtitle="Select specific batches or leave unselected to publish across the entire course"
      >
        {publishModal && (
          <div className="space-y-4 text-xs">
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {batches.map((b) => (
                <label key={b._id} className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedBatches.includes(b._id)}
                    onChange={(e) =>
                      setSelectedBatches((prev) => (e.target.checked ? [...prev, b._id] : prev.filter((x) => x !== b._id)))
                    }
                  />
                  <span className="font-semibold">{b.name} ({b.code})</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPublishModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">Cancel</button>
              <button
                onClick={() =>
                  handleReviewAction(
                    publishModal._id,
                    publishModal.status === 'approved' ? 'publish' : 'approve_and_publish',
                    { publishedBatches: selectedBatches }
                  )
                }
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold"
              >
                Confirm Publish
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Metadata Modal */}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Study Material Details">
        <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
          <input required value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} placeholder="Title" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          <div className="grid grid-cols-2 gap-2">
            <input required value={editForm.subject} onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })} placeholder="Subject" className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
            <input value={editForm.topic} onChange={(e) => setEditForm({ ...editForm, topic: e.target.value })} placeholder="Topic" className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          </div>
          <textarea rows={3} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} placeholder="Description" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          <input value={editForm.tags} onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })} placeholder="Tags" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold">Save</button>
          </div>
        </form>
      </Modal>

      {/* Direct Admin Upload Modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Study Material (Admin)">
        <form onSubmit={handleAdminUpload} className="space-y-3 text-xs">
          <select required value={uploadForm.course} onChange={(e) => setUploadForm({ ...uploadForm, course: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50">
            <option value="">Select Course</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="Subject" value={uploadForm.subject} onChange={(e) => setUploadForm({ ...uploadForm, subject: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
            <input placeholder="Topic" value={uploadForm.topic} onChange={(e) => setUploadForm({ ...uploadForm, topic: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          </div>
          <input required placeholder="Title" value={uploadForm.title} onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          <textarea rows={2} placeholder="Description" value={uploadForm.description} onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          <input type="file" required accept=".pdf,.ppt,.pptx,.doc,.docx,.png,.jpg,.jpeg,.webp" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input type="checkbox" checked={uploadForm.publishImmediately} onChange={(e) => setUploadForm({ ...uploadForm, publishImmediately: e.target.checked })} />
            Publish immediately to enrolled students
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUploadOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold">Upload</button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal
        open={Boolean(preview)}
        onClose={() => {
          if (preview?.url) URL.revokeObjectURL(preview.url);
          setPreview(null);
        }}
        title={preview?.title || 'Document Preview'}
        maxWidth="max-w-4xl"
      >
        {preview && (
          <div>
            {preview.mimeType?.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(preview.fileType) ? (
              <img src={preview.url} alt={preview.title} className="max-h-[70vh] mx-auto rounded-xl object-contain" />
            ) : preview.fileType === 'pdf' || preview.mimeType === 'application/pdf' ? (
              <iframe src={preview.url} title={preview.title} className="w-full h-[70vh] rounded-xl border border-slate-200" />
            ) : (
              <div className="p-8 text-center space-y-3 text-xs">
                <FileText className="w-10 h-10 text-[#583BFF] mx-auto" />
                <p>Download to inspect `.{preview.fileType}` document.</p>
                <a href={preview.url} download className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold">
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
