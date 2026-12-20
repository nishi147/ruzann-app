import { useEffect, useMemo, useState } from 'react';
import { FileText, Download, Eye, Tag, BookOpen } from 'lucide-react';
import api from '../../api/axios';
import { SearchBar, Modal, LoadingSkeleton, EmptyState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const StudentMaterials = () => {
  const { showToast } = useToast();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .get('/materials', { params: { search: search || undefined } })
      .then((res) => setMaterials(res.data.materials || []))
      .catch((err) => showToast(err.message || 'Failed to load study materials', 'error'))
      .finally(() => setLoading(false));
  }, [search]);

  const subjects = useMemo(() => {
    const s = new Set(materials.map((m) => m.subject || 'General'));
    return ['all', ...Array.from(s)];
  }, [materials]);

  const groupedBySubject = useMemo(() => {
    const map = new Map();
    materials
      .filter((m) => subjectFilter === 'all' || (m.subject || 'General') === subjectFilter)
      .forEach((m) => {
        const key = m.subject || 'General';
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(m);
      });
    return Array.from(map.entries());
  }, [materials, subjectFilter]);

  const handleAccess = async (mat, isDownload = false) => {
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
      showToast(err.message || 'Unable to access study material', 'error');
    }
  };

  if (loading && materials.length === 0) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-lg text-[#101828] dark:text-white">Study Materials</h2>
        <p className="text-xs text-slate-500">Approved &amp; published notes, slides, and resources for your enrolled courses</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBar value={search} onChange={setSearch} placeholder="Search notes, topics, or courses..." className="flex-1 max-w-md" />
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {subjects.map((sub) => (
            <button
              key={sub}
              onClick={() => setSubjectFilter(sub)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                subjectFilter === sub
                  ? 'bg-[#583BFF] text-white'
                  : 'bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {sub === 'all' ? 'All Subjects' : sub}
            </button>
          ))}
        </div>
      </div>

      {groupedBySubject.length === 0 ? (
        <EmptyState title="No study materials yet" description="Published resources from your teachers will appear here." />
      ) : (
        <div className="space-y-5">
          {groupedBySubject.map(([subject, items]) => (
            <section key={subject} className="space-y-2.5">
              <h3 className="font-display font-bold text-sm text-[#583BFF] flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" /> {subject} ({items.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {items.map((m) => (
                  <div key={m._id} className="rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-[#583BFF]">{m.course?.title}</span>
                          {m.topic && <span className="text-slate-400">• {m.topic}</span>}
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 uppercase text-[10px] font-bold">
                            {m.fileType}
                          </span>
                        </div>
                        <h4 className="font-display font-bold text-sm text-[#101828] dark:text-white mt-1">{m.title}</h4>
                        <p className="text-[11px] text-slate-400">
                          Published {new Date(m.publishedAt || m.createdAt).toLocaleDateString()}
                          {m.uploadedBy?.name ? ` • By ${m.uploadedBy.name}` : ''}
                        </p>
                      </div>
                      <FileText className="w-5 h-5 text-[#583BFF] shrink-0" />
                    </div>

                    {m.description && <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{m.description}</p>}

                    {(m.tags || []).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {m.tags.map((tg, i) => (
                          <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F6F4FF] text-[#583BFF] text-[10px] font-semibold">
                            <Tag className="w-2.5 h-2.5" /> {tg}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => handleAccess(m, false)}
                        className="flex-1 py-2 rounded-xl bg-[#F6F4FF] dark:bg-indigo-950/50 text-[#583BFF] font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      <button
                        onClick={() => handleAccess(m, true)}
                        className="flex-1 py-2 rounded-xl bg-[#583BFF] text-white font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(preview)}
        onClose={() => {
          if (preview?.url) URL.revokeObjectURL(preview.url);
          setPreview(null);
        }}
        title={preview?.title || 'Preview'}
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
                <p>Click Download to open `.{preview.fileType}` files cleanly on your device.</p>
                <a href={preview.url} download className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold">
                  <Download className="w-3.5 h-3.5" /> Download File
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
