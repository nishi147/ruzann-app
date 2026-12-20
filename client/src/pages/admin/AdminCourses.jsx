import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit2, Eye, FileText, Users, Grid3X3, ExternalLink, Link2 } from 'lucide-react';
import api from '../../api/axios';
import { CourseCard, SearchBar, Modal, ConfirmationDialog, StatusBadge, LoadingSkeleton, EmptyState } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const emptyForm = {
  title: '',
  code: '',
  description: '',
  category: 'Mathematics',
  program: '',
  classType: 'group',
  maxStudentsPerSession: 50,
  duration: '12 Weeks',
  fee: 0,
  status: 'published',
  assignedTeachers: [],
};

export const AdminCourses = () => {
  const { showToast } = useToast();
  const [courses, setCourses] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // Course detail inspector state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [materialForm, setMaterialForm] = useState({ title: '', fileUrl: '', description: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [cRes, pRes, tRes] = await Promise.all([
        api.get('/courses', { params: { search } }),
        api.get('/courses/programs'),
        api.get('/teachers'),
      ]);
      setCourses(cRes.data.courses || []);
      setPrograms(pRes.data.programs || []);
      setTeachers(tRes.data.teachers || []);
    } catch (err) {
      showToast(err.message || 'Failed to load courses', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search]);

  const openDetails = async (c) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    setMaterialForm({ title: '', fileUrl: '', description: '' });
    try {
      const { data } = await api.get(`/courses/${c._id}`);
      setDetailData(data);
    } catch (err) {
      showToast(err.message || 'Failed to load course details', 'error');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAddMaterial = async (e) => {
    e.preventDefault();
    if (!detailData?.course?._id) return;
    try {
      await api.post(`/courses/${detailData.course._id}/materials`, materialForm);
      showToast('Study material added');
      setMaterialForm({ title: '', fileUrl: '', description: '' });
      const { data } = await api.get(`/courses/${detailData.course._id}`);
      setDetailData(data);
    } catch (err) {
      showToast(err.message || 'Failed to add material', 'error');
    }
  };

  const handleDeleteMaterial = async (materialId) => {
    if (!detailData?.course?._id) return;
    try {
      await api.delete(`/courses/${detailData.course._id}/materials/${materialId}`);
      showToast('Material removed');
      const { data } = await api.get(`/courses/${detailData.course._id}`);
      setDetailData(data);
    } catch (err) {
      showToast(err.message || 'Failed to remove material', 'error');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      title: c.title,
      code: c.code,
      description: c.description || '',
      category: c.category || '',
      program: c.program?._id || '',
      classType: c.classType || 'group',
      maxStudentsPerSession: c.classType === 'one_to_one' ? 1 : c.maxStudentsPerSession || 50,
      duration: c.duration || '12 Weeks',
      fee: c.fee || 0,
      status: c.status || 'published',
      assignedTeachers: (c.assignedTeachers || []).map((t) => t._id || t),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/courses/${editing._id}`, form);
        showToast('Course updated');
      } else {
        await api.post('/courses', form);
        showToast('Course created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to save course', 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/courses/${deleteTarget._id}`);
      showToast('Course deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to delete course', 'error');
    }
  };

  const toggleTeacher = (id) => {
    setForm((prev) => ({
      ...prev,
      assignedTeachers: prev.assignedTeachers.includes(id)
        ? prev.assignedTeachers.filter((t) => t !== id)
        : [...prev.assignedTeachers, id],
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SearchBar value={search} onChange={setSearch} placeholder="Search courses..." className="max-w-md flex-1" />
        <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> Create Course
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : courses.length === 0 ? (
        <EmptyState title="No courses found" description="Create your first course to get started." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {courses.map((c) => (
            <div key={c._id} className="relative group">
              <CourseCard course={c} onOpen={() => openDetails(c)} />
              <div className="absolute top-3 right-3 z-20 flex gap-1.5">
                <button onClick={() => openDetails(c)} className="p-2 rounded-xl bg-white/90 text-slate-800 shadow hover:bg-white" title="View Course Info"><Eye className="w-3.5 h-3.5" /></button>
                <button onClick={() => openEdit(c)} className="p-2 rounded-xl bg-white/90 text-slate-800 shadow hover:bg-white" title="Edit"><Edit2 className="w-3.5 h-3.5" /></button>
                <button onClick={() => setDeleteTarget(c)} className="p-2 rounded-xl bg-white/90 text-rose-600 shadow hover:bg-white" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Course Full Details Inspector */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData?.course?.title || 'Course Details'}
        subtitle={detailData?.course ? `${detailData.course.code} • ${detailData.course.category} • ${detailData.course.duration}` : undefined}
        maxWidth="max-w-3xl"
      >
        {detailLoading || !detailData ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={detailData.course.status} />
              <StatusBadge
                status={detailData.course.classType || 'group'}
                label={detailData.course.classType === 'one_to_one' ? '1:1 Personal Classes' : `Group Classes (Max ${detailData.course.maxStudentsPerSession || 50})`}
              />
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold">
                Fee: ₹{(detailData.course.fee || 0).toLocaleString()}
              </span>
              {detailData.course.program?.name && (
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold">
                  {detailData.course.program.name}
                </span>
              )}
            </div>

            {detailData.course.description && (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{detailData.course.description}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-bold mb-2 flex items-center gap-1.5"><Grid3X3 className="w-3.5 h-3.5 text-indigo-600" /> Batches ({detailData.batches?.length || 0})</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(detailData.batches || []).length === 0 ? (
                    <p className="text-xs text-slate-400">Not linked to any batches.</p>
                  ) : (
                    detailData.batches.map((b) => (
                      <div key={b._id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex justify-between">
                        <span className="font-semibold">{b.name} ({b.code})</span>
                        <span className="text-slate-500">{b.students?.length || 0} students</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold mb-2 flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-emerald-600" /> Enrolled Students ({detailData.enrollments?.length || 0})</p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(detailData.enrollments || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No students enrolled yet.</p>
                  ) : (
                    detailData.enrollments.map((en) => (
                      <div key={en._id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex justify-between">
                        <span className="font-semibold truncate">{en.student?.name || 'Student'}</span>
                        <span className="text-indigo-600 font-bold shrink-0">{en.progressPercent || 0}%</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Study Materials */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <p className="text-xs font-bold flex items-center gap-1.5"><FileText className="w-3.5 h-3.5 text-violet-600" /> Study Materials ({detailData.course.materials?.length || 0})</p>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {(detailData.course.materials || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No study materials uploaded yet.</p>
                ) : (
                  detailData.course.materials.map((m) => (
                    <div key={m._id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{m.title}</p>
                        {m.description && <p className="text-[11px] text-slate-400 truncate">{m.description}</p>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {m.fileUrl && (
                          <a href={m.fileUrl} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600" title="Open Resource">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button onClick={() => handleDeleteMaterial(m._id)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600" title="Delete Material">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddMaterial} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <input required placeholder="Material title" value={materialForm.title} onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })} className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                <input required placeholder="Resource URL (PDF / Drive / Link)" value={materialForm.fileUrl} onChange={(e) => setMaterialForm({ ...materialForm, fileUrl: e.target.value })} className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                <button type="submit" className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" /> Add Material
                </button>
              </form>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Course' : 'Create Course'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Course Title</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Code</label>
              <input required disabled={Boolean(editing)} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="MTH-101" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Program</label>
              <select value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Program</option>
                {programs.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Fee (INR)</label>
              <input type="number" min={0} value={form.fee} onChange={(e) => setForm({ ...form, fee: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Class Format</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, classType: 'one_to_one', maxStudentsPerSession: 1 })}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    form.classType === 'one_to_one'
                      ? 'border-[#583BFF] bg-[#F5F3FF] text-[#583BFF]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-bold">1:1 Personal</p>
                  <p className="text-[10px] opacity-80">1 Tutor • 1 Student</p>
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, classType: 'group', maxStudentsPerSession: form.maxStudentsPerSession < 2 ? 50 : form.maxStudentsPerSession })}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    form.classType !== 'one_to_one'
                      ? 'border-[#583BFF] bg-[#F5F3FF] text-[#583BFF]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <p className="text-xs font-bold">Group Classes</p>
                  <p className="text-[10px] opacity-80">1 Tutor • Batch Students</p>
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Max Students / Session</label>
              <input
                type="number"
                min={form.classType === 'one_to_one' ? 1 : 2}
                max={500}
                disabled={form.classType === 'one_to_one'}
                value={form.classType === 'one_to_one' ? 1 : form.maxStudentsPerSession}
                onChange={(e) => setForm({ ...form, maxStudentsPerSession: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Duration</label>
              <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="12 Weeks" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Assign Teachers</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-28 overflow-y-auto">
              {teachers.map((t) => (
                <label key={t._id} className="flex items-center gap-2 text-xs p-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input type="checkbox" checked={form.assignedTeachers.includes(t._id)} onChange={() => toggleTeacher(t._id)} />
                  <span>{t.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Course</button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        danger
        title="Delete Course"
        message={`Delete "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmText="Delete"
      />
    </div>
  );
};
