import { useEffect, useState } from 'react';
import {
  Upload,
  FileText,
  Trash2,
  Download,
  Eye,
  Edit2,
  AlertCircle,
  Tag,
  Send,
  Save,
} from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, StatusBadge, Modal, LoadingSkeleton, EmptyState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'pending_approval', label: 'Pending Approval' },
  { id: 'approved', label: 'Approved' },
  { id: 'published', label: 'Published' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'draft', label: 'Drafts' },
];

const ACCEPTED_TYPES = '.pdf,.ppt,.pptx,.doc,.docx,.png,.jpg,.jpeg,.webp';

export const TeacherMaterials = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [counts, setCounts] = useState({});
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  // Upload form
  const [form, setForm] = useState({
    course: '',
    batch: '',
    subject: 'Mathematics',
    topic: '',
    title: '',
    description: '',
    tags: '',
  });
  const [file, setFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Edit / Resubmit modal
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', subject: '', topic: '', description: '', tags: '' });
  const [editFile, setEditFile] = useState(null);

  // Preview modal
  const [preview, setPreview] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [mRes, cRes, bRes] = await Promise.all([
        api.get('/materials', { params: { status: statusFilter } }),
        api.get('/courses'),
        api.get('/teachers/me/batches'),
      ]);
      setMaterials(mRes.data.materials || []);
      setCounts(mRes.data.counts || {});
      setCourses(cRes.data.courses || []);
      setBatches(bRes.data.batches || []);
      if (!form.course && cRes.data.courses?.[0]) {
        setForm((prev) => ({
          ...prev,
          course: cRes.data.courses[0]._id,
          subject: cRes.data.courses[0].category || 'General',
        }));
      }
    } catch (err) {
      showToast(err.message || 'Failed to load study materials', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleUpload = async (e, saveAsDraft = false) => {
    e?.preventDefault();
    if (!form.course || !form.title.trim()) {
      return showToast('Course and Material Title are required.', 'error');
    }
    if (!file) {
      return showToast('Please select a PDF, PPT, DOC/DOCX, or image file.', 'error');
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append('course', form.course);
      if (form.batch) fd.append('batch', form.batch);
      fd.append('subject', form.subject);
      fd.append('topic', form.topic);
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('tags', form.tags);
      fd.append('saveAsDraft', String(saveAsDraft));
      fd.append('file', file);

      await api.post('/materials', fd, {
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
        },
      });
      showToast(saveAsDraft ? 'Saved as draft' : 'Submitted for Super Admin approval');
      setForm((prev) => ({ ...prev, topic: '', title: '', description: '', tags: '' }));
      setFile(null);
      setUploadProgress(0);
      load();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Upload failed', 'error');
    } finally {
      setSubmitting(false);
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

  const openEdit = (m) => {
    setEditing(m);
    setEditForm({
      title: m.title || '',
      subject: m.subject || '',
      topic: m.topic || '',
      description: m.description || '',
      tags: (m.tags || []).join(', '),
    });
    setEditFile(null);
  };

  const handleUpdateAndResubmit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    try {
      const fd = new FormData();
      fd.append('title', editForm.title);
      fd.append('subject', editForm.subject);
      fd.append('topic', editForm.topic);
      fd.append('description', editForm.description);
      fd.append('tags', editForm.tags);
      fd.append('submitForApproval', 'true');
      if (editFile) fd.append('file', editFile);
      await api.put(`/materials/${editing._id}`, fd);
      showToast('Updated & resubmitted for Super Admin approval');
      setEditing(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to update material', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/materials/${id}`);
      showToast('Material removed');
      load();
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  if (loading && materials.length === 0) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-xl text-[#101828] dark:text-white">Study Materials</h2>
        <p className="text-xs text-slate-500">
          Submit PDF, PPT, DOC/DOCX, or image notes. Super Admin approval &amp; publishing is required before students can access them.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <DashboardCard title="Upload Study Material" subtitle="Sent to Super Admin for approval">
          <form onSubmit={(e) => handleUpload(e, false)} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Course</label>
              <select
                required
                value={form.course}
                onChange={(e) => {
                  const cObj = courses.find((c) => c._id === e.target.value);
                  setForm({ ...form, course: e.target.value, subject: cObj?.category || form.subject });
                }}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">Select Course</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">Batch (Optional)</label>
              <select
                value={form.batch}
                onChange={(e) => setForm({ ...form, batch: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="">All Course Batches</option>
                {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Subject (e.g. Algebra)"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                placeholder="Topic / Chapter"
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>

            <input
              required
              placeholder="Material Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <textarea
              rows={2}
              placeholder="Description & learning notes..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <input
              placeholder="Tags (comma separated: notes, revision, pdf)"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />

            <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40">
              <label className="block font-semibold mb-1">Attach File (PDF, PPT, DOC/DOCX, Images • Max 25MB)</label>
              <input
                type="file"
                accept={ACCEPTED_TYPES}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
              {file && (
                <p className="text-[11px] text-[#583BFF] font-semibold mt-1">
                  Selected: {file.name} ({Math.round(file.size / 1024)} KB)
                </p>
              )}
            </div>

            {submitting && uploadProgress > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-semibold">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-[#583BFF] transition-all" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleUpload(null, true)}
                className="py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> Save Draft
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="py-2.5 rounded-xl bg-[#583BFF] text-white font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> Submit Approval
              </button>
            </div>
          </form>
        </DashboardCard>

        <DashboardCard title="My Submitted Materials" className="lg:col-span-2">
          <div className="space-y-4">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setStatusFilter(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                    statusFilter === t.id
                      ? 'bg-[#583BFF] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                  {t.id !== 'all' && counts[t.id] ? ` (${counts[t.id]})` : ''}
                </button>
              ))}
            </div>

            {materials.length === 0 ? (
              <EmptyState title="No study materials found" description="Upload a file on the left to submit for Super Admin review." />
            ) : (
              <div className="space-y-3">
                {materials.map((m) => (
                  <div key={m._id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusBadge status={m.status} />
                          <span className="font-semibold text-[#583BFF]">{m.course?.title}</span>
                          {m.batch?.name && <span className="text-slate-400">• {m.batch.name}</span>}
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 uppercase text-[10px] font-bold">
                            {m.fileType}
                          </span>
                        </div>
                        <h4 className="font-display font-bold text-sm text-[#101828] dark:text-white mt-1">{m.title}</h4>
                        <p className="text-slate-500">
                          Subject: <strong>{m.subject}</strong>
                          {m.topic ? ` • Topic: ${m.topic}` : ''} • {new Date(m.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button onClick={() => handleOpenFile(m, false)} className="p-2 rounded-lg bg-indigo-50 text-indigo-600" title="Preview">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleOpenFile(m, true)} className="p-2 rounded-lg bg-slate-100 text-slate-700" title="Download">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {['draft', 'rejected', 'pending_approval'].includes(m.status) && (
                          <button onClick={() => openEdit(m)} className="p-2 rounded-lg bg-amber-50 text-amber-700" title="Edit / Resubmit">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {['draft', 'rejected', 'pending_approval'].includes(m.status) && (
                          <button onClick={() => handleDelete(m._id)} className="p-2 rounded-lg bg-rose-50 text-rose-600" title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {m.description && <p className="text-slate-600 dark:text-slate-300">{m.description}</p>}

                    {(m.tags || []).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {m.tags.map((tg, i) => (
                          <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F6F4FF] text-[#583BFF] text-[10px] font-semibold">
                            <Tag className="w-2.5 h-2.5" /> {tg}
                          </span>
                        ))}
                      </div>
                    )}

                    {m.status === 'rejected' && m.rejectionReason && (
                      <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">Admin Rejection Reason:</p>
                          <p>{m.rejectionReason}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </DashboardCard>
      </div>

      {/* Edit & Resubmit Modal */}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit & Resubmit: ${editing?.title || ''}`}>
        <form onSubmit={handleUpdateAndResubmit} className="space-y-3 text-xs">
          <input required value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} placeholder="Title" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          <div className="grid grid-cols-2 gap-2">
            <input required value={editForm.subject} onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })} placeholder="Subject" className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
            <input value={editForm.topic} onChange={(e) => setEditForm({ ...editForm, topic: e.target.value })} placeholder="Topic" className="px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          </div>
          <textarea rows={3} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} placeholder="Description" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          <input value={editForm.tags} onChange={(e) => setEditForm({ ...editForm, tags: e.target.value })} placeholder="Tags (comma separated)" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50" />
          <div>
            <label className="block font-semibold mb-1">Replace File (Optional)</label>
            <input type="file" accept={ACCEPTED_TYPES} onChange={(e) => setEditFile(e.target.files?.[0] || null)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold inline-flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5" /> Resubmit for Approval
            </button>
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
          <div className="space-y-3">
            {preview.mimeType?.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(preview.fileType) ? (
              <img src={preview.url} alt={preview.title} className="max-h-[70vh] mx-auto rounded-xl object-contain" />
            ) : preview.fileType === 'pdf' || preview.mimeType === 'application/pdf' ? (
              <iframe src={preview.url} title={preview.title} className="w-full h-[70vh] rounded-xl border border-slate-200" />
            ) : (
              <div className="p-8 text-center space-y-3 text-xs">
                <FileText className="w-10 h-10 text-[#583BFF] mx-auto" />
                <p className="text-slate-600">Inline browser preview is available for PDF &amp; image files. Download to open `.{preview.fileType}` files.</p>
                <a href={preview.url} download className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold">
                  <Download className="w-3.5 h-3.5" /> Download Document
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
