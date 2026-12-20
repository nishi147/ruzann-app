import { useEffect, useState } from 'react';
import { Plus, Edit2, Power, Eye, KeyRound, Mail, Phone, Award, BookOpen, Grid3X3, Video } from 'lucide-react';
import api from '../../api/axios';
import { DataTable, SearchBar, FilterDropdown, Modal, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const emptyForm = {
  name: '',
  email: '',
  password: '',
  phone: '',
  specialization: '',
  qualification: '',
  experienceYears: 0,
  bio: '',
  resetPassword: '',
};

export const AdminTeachers = () => {
  const { showToast } = useToast();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/teachers', { params: { search, status: statusFilter } });
      setTeachers(data.teachers || []);
    } catch (err) {
      showToast(err.message || 'Failed to load teachers', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, statusFilter]);

  const openDetails = async (t) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const { data } = await api.get(`/teachers/${t._id}`);
      setDetailData(data);
    } catch (err) {
      showToast(err.message || 'Failed to load teacher info', 'error');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      name: t.name || '',
      email: t.email || '',
      password: '',
      phone: t.phone || '',
      specialization: t.profile?.specialization || '',
      qualification: t.profile?.qualification || '',
      experienceYears: t.profile?.experienceYears || 0,
      bio: t.profile?.bio || '',
      resetPassword: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/teachers/${editing._id}`, form);
        showToast('Teacher updated');
      } else {
        await api.post('/teachers', form);
        showToast('Teacher account created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to save teacher', 'error');
    }
  };

  const toggleActive = async (t) => {
    try {
      await api.put(`/teachers/${t._id}`, { isActive: !t.isActive });
      showToast(`Teacher ${t.isActive ? 'deactivated' : 'activated'}`);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Teacher',
      render: (r) => (
        <button onClick={() => openDetails(r)} className="text-left group">
          <p className="font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 transition">{r.name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
          {r.phone && <p className="text-[11px] text-slate-400">{r.phone}</p>}
        </button>
      ),
    },
    { key: 'empId', header: 'Employee ID', render: (r) => <span className="font-mono text-xs">{r.profile?.employeeId || '—'}</span> },
    { key: 'spec', header: 'Specialization', render: (r) => r.profile?.specialization || '—' },
    { key: 'batches', header: 'Batches / Students', render: (r) => `${r.batchCount || 0} batches • ${r.studentCount || 0} students` },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.isActive ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button onClick={() => openDetails(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title="View Full Info"><Eye className="w-4 h-4" /></button>
          <button onClick={() => openEdit(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600" title="Edit"><Edit2 className="w-4 h-4" /></button>
          <button onClick={() => toggleActive(r)} className={`p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 ${r.isActive ? 'text-amber-600' : 'text-emerald-600'}`} title={r.isActive ? 'Deactivate' : 'Activate'}><Power className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 gap-2.5 max-w-xl">
          <SearchBar value={search} onChange={setSearch} placeholder="Search teachers..." className="flex-1" />
          <FilterDropdown
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: '', label: 'All Status' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
        <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Teacher
        </button>
      </div>

      {loading ? <LoadingSkeleton rows={4} /> : <DataTable columns={columns} data={teachers} />}

      {/* Teacher Info Inspector Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData?.teacher?.name || 'Teacher Information'}
        subtitle={detailData?.profile?.employeeId ? `Employee ID: ${detailData.profile.employeeId}` : undefined}
        maxWidth="max-w-3xl"
      >
        {detailLoading || !detailData ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5">
                <p className="text-[10px] font-bold uppercase text-slate-400">Contact</p>
                <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-slate-400" /> {detailData.teacher.email}</p>
                <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" /> {detailData.teacher.phone || 'Not provided'}</p>
                <StatusBadge status={detailData.teacher.isActive ? 'active' : 'inactive'} />
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5">
                <p className="text-[10px] font-bold uppercase text-slate-400">Credentials</p>
                <p className="flex items-center gap-1.5"><Award className="w-3.5 h-3.5 text-slate-400" /> Specialization: {detailData.profile?.specialization || '—'}</p>
                <p><strong>Qualification:</strong> {detailData.profile?.qualification || '—'}</p>
                <p><strong>Experience:</strong> {detailData.profile?.experienceYears || 0} years</p>
              </div>
            </div>

            {detailData.profile?.bio && (
              <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 text-xs text-slate-700 dark:text-slate-300">
                {detailData.profile.bio}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-bold mb-2 flex items-center gap-1.5"><Grid3X3 className="w-3.5 h-3.5 text-indigo-600" /> Assigned Batches ({detailData.batches?.length || 0})</p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {(detailData.batches || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No batches assigned.</p>
                  ) : (
                    detailData.batches.map((b) => (
                      <div key={b._id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex justify-between">
                        <span className="font-semibold">{b.name}</span>
                        <span className="text-slate-500">{b.students?.length || 0} students</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-bold mb-2 flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5 text-emerald-600" /> Assigned Courses ({detailData.courses?.length || 0})</p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {(detailData.courses || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No courses assigned.</p>
                  ) : (
                    detailData.courses.map((c) => (
                      <div key={c._id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex justify-between">
                        <span className="font-semibold">{c.title}</span>
                        <span className="font-mono text-slate-400">{c.code}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold mb-2 flex items-center gap-1.5"><Video className="w-3.5 h-3.5 text-violet-600" /> Recent Classes ({detailData.classes?.length || 0})</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {(detailData.classes || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No classes scheduled.</p>
                ) : (
                  detailData.classes.map((cl) => (
                    <div key={cl._id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">{cl.title}</p>
                        <p className="text-[11px] text-slate-400">{cl.batch?.name} • {new Date(cl.date).toLocaleDateString()} ({cl.startTime})</p>
                      </div>
                      <StatusBadge status={cl.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Teacher' : 'Create Teacher Account'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            {!editing ? (
              <div>
                <label className="block text-xs font-semibold mb-1">Initial Password</label>
                <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold mb-1 flex items-center gap-1"><KeyRound className="w-3 h-3" /> Reset Password (optional)</label>
                <input type="password" minLength={6} value={form.resetPassword} onChange={(e) => setForm({ ...form, resetPassword: e.target.value })} placeholder="Leave blank to keep" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Specialization</label>
              <input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Qualification</label>
              <input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Experience (Yrs)</label>
              <input type="number" min={0} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Bio</label>
            <textarea rows={2} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Teacher</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
