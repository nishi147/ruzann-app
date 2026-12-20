import { useEffect, useState } from 'react';
import {
  Plus, Edit2, UserX, UserCheck, KeyRound, Eye, Check, X,
  BookOpen, CheckCircle2, FileText, CreditCard, Award, Phone, Mail, User, MapPin, Calendar,
} from 'lucide-react';
import api from '../../api/axios';
import {
  DataTable,
  SearchBar,
  FilterDropdown,
  Modal,
  ConfirmationDialog,
  StatusBadge,
  Pagination,
  LoadingSkeleton,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const emptyForm = {
  name: '',
  email: '',
  password: '',
  phone: '',
  dateOfBirth: '',
  guardianName: '',
  guardianPhone: '',
  country: 'India',
  address: '',
  program: '',
  batch: '',
  courseIds: [],
  resetPassword: '',
};

export const AdminStudents = () => {
  const { showToast } = useToast();
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // Student full detail inspector state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailTab, setDetailTab] = useState('profile');

  const load = async () => {
    setLoading(true);
    try {
      const [stuRes, batchRes, progRes, courseRes] = await Promise.all([
        api.get('/students', { params: { search, status: statusFilter, batchId: batchFilter, page, limit: 15 } }),
        api.get('/batches'),
        api.get('/courses/programs'),
        api.get('/courses'),
      ]);
      setStudents(stuRes.data.students || []);
      setPages(stuRes.data.pagination?.pages || 1);
      setBatches(batchRes.data.batches || []);
      setPrograms(progRes.data.programs || []);
      setCourses(courseRes.data.courses || []);
    } catch (err) {
      showToast(err.message || 'Failed to load students', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, statusFilter, batchFilter, page]);

  const openDetails = async (stu) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailTab('profile');
    setDetailData(null);
    try {
      const { data } = await api.get(`/students/${stu._id}`);
      setDetailData(data);
    } catch (err) {
      showToast(err.message || 'Failed to load student details', 'error');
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

  const openEdit = async (stu) => {
    setEditing(stu);
    setForm({
      name: stu.name || '',
      email: stu.email || '',
      password: '',
      phone: stu.phone || '',
      dateOfBirth: stu.profile?.dateOfBirth ? stu.profile.dateOfBirth.slice(0, 10) : '',
      guardianName: stu.profile?.guardianName || '',
      guardianPhone: stu.profile?.guardianPhone || '',
      country: stu.profile?.country || 'India',
      address: stu.profile?.address || '',
      program: stu.profile?.program?._id || '',
      batch: stu.profile?.batch?._id || '',
      courseIds: [],
      resetPassword: '',
    });
    setModalOpen(true);

    // Prefill existing enrolled courses
    try {
      const { data } = await api.get(`/students/${stu._id}`);
      const enrolledIds = (data.enrollments || []).map((e) => e.course?._id).filter(Boolean);
      setForm((prev) => ({ ...prev, courseIds: enrolledIds }));
    } catch (_) {}
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/students/${editing._id}`, { ...form, syncCourses: true });
        showToast('Student updated successfully');
      } else {
        await api.post('/students', form);
        showToast('Student created successfully');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to save student', 'error');
    }
  };

  const handleDeactivate = async () => {
    try {
      await api.delete(`/students/${confirmDeactivate._id}`);
      showToast('Student account deactivated');
      setConfirmDeactivate(null);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReactivate = async (stu) => {
    try {
      await api.put(`/students/${stu._id}`, { isActive: true });
      showToast('Student account reactivated');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleBatchApproval = async (studentId, action) => {
    try {
      await api.put(`/students/${studentId}`, { batchApprovalAction: action });
      showToast(action === 'approve' ? 'Batch request approved' : 'Batch request rejected');
      load();
      if (detailOpen && detailData?.student?._id === studentId) {
        const { data } = await api.get(`/students/${studentId}`);
        setDetailData(data);
      }
    } catch (err) {
      showToast(err.message || 'Batch action failed', 'error');
    }
  };

  const toggleCourse = (id) => {
    setForm((prev) => ({
      ...prev,
      courseIds: prev.courseIds.includes(id)
        ? prev.courseIds.filter((c) => c !== id)
        : [...prev.courseIds, id],
    }));
  };

  const columns = [
    {
      key: 'name',
      header: 'Student',
      render: (r) => (
        <button onClick={() => openDetails(r)} className="text-left group">
          <p className="font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 transition">{r.name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
          {r.phone && <p className="text-[11px] text-slate-400">{r.phone}</p>}
        </button>
      ),
    },
    { key: 'studentId', header: 'ID', render: (r) => <span className="font-mono text-xs">{r.profile?.studentId || '—'}</span> },
    { key: 'program', header: 'Program', render: (r) => r.profile?.program?.name || '—' },
    {
      key: 'batch',
      header: 'Batch',
      render: (r) => (
        <div>
          <span>{r.profile?.batch?.name || 'Unassigned'}</span>
          {r.profile?.batchApprovalStatus === 'pending' && r.profile?.pendingBatch && (
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-[11px] font-semibold text-amber-600">
                Pending: {r.profile.pendingBatch.name}
              </span>
              <button onClick={() => handleBatchApproval(r._id, 'approve')} className="p-0.5 rounded bg-emerald-100 text-emerald-700" title="Approve Batch">
                <Check className="w-3 h-3" />
              </button>
              <button onClick={() => handleBatchApproval(r._id, 'reject')} className="p-0.5 rounded bg-rose-100 text-rose-700" title="Reject Batch">
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.isActive ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button onClick={() => openDetails(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300" title="View Full Info">
            <Eye className="w-4 h-4" />
          </button>
          <button onClick={() => openEdit(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600" title="Edit">
            <Edit2 className="w-4 h-4" />
          </button>
          {r.isActive ? (
            <button onClick={() => setConfirmDeactivate(r)} className="p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600" title="Deactivate">
              <UserX className="w-4 h-4" />
            </button>
          ) : (
            <button onClick={() => handleReactivate(r)} className="p-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600" title="Reactivate">
              <UserCheck className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap gap-2.5 max-w-2xl">
          <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, email, phone, or ID..." className="flex-1 min-w-[200px]" />
          <FilterDropdown
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(1); }}
            options={[
              { value: '', label: 'All Status' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
          <FilterDropdown
            value={batchFilter}
            onChange={(v) => { setBatchFilter(v); setPage(1); }}
            options={[
              { value: '', label: 'All Batches' },
              ...batches.map((b) => ({ value: b._id, label: b.name })),
            ]}
          />
        </div>
        <button
          onClick={openCreate}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Student
        </button>
      </div>

      {loading ? <LoadingSkeleton rows={5} /> : <DataTable columns={columns} data={students} />}
      <Pagination page={page} pages={pages} onPageChange={setPage} />

      {/* Full Student Info Inspector Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailData?.student?.name || 'Student Information'}
        subtitle={detailData?.profile?.studentId ? `ID: ${detailData.profile.studentId} • ${detailData.student.email}` : undefined}
        maxWidth="max-w-3xl"
      >
        {detailLoading || !detailData ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="space-y-4">
            {/* Quick Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40">
                <p className="text-[11px] text-slate-500 flex items-center gap-1"><BookOpen className="w-3 h-3" /> Courses</p>
                <p className="font-display font-bold text-lg text-indigo-700 dark:text-indigo-300">{detailData.enrollments?.length || 0}</p>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40">
                <p className="text-[11px] text-slate-500 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Attendance</p>
                <p className="font-display font-bold text-lg text-emerald-700 dark:text-emerald-300">{detailData.attendanceSummary?.percentage ?? 100}%</p>
              </div>
              <div className="p-3 rounded-2xl bg-violet-50 dark:bg-violet-950/40">
                <p className="text-[11px] text-slate-500 flex items-center gap-1"><FileText className="w-3 h-3" /> Submissions</p>
                <p className="font-display font-bold text-lg text-violet-700 dark:text-violet-300">{detailData.submissions?.length || 0}</p>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40">
                <p className="text-[11px] text-slate-500 flex items-center gap-1"><Award className="w-3 h-3" /> Certificates</p>
                <p className="font-display font-bold text-lg text-amber-700 dark:text-amber-300">{detailData.certificates?.length || 0}</p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[
                { key: 'profile', label: 'Profile' },
                { key: 'courses', label: `Courses (${detailData.enrollments?.length || 0})` },
                { key: 'attendance', label: 'Attendance' },
                { key: 'submissions', label: `Submissions (${detailData.submissions?.length || 0})` },
                { key: 'payments', label: `Fees (${detailData.payments?.length || 0})` },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setDetailTab(t.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                    detailTab === t.key ? 'bg-[#583BFF] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'profile' && (
              <div className="space-y-3">
                {detailData.profile?.batchApprovalStatus === 'pending' && detailData.profile?.pendingBatch && (
                  <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                      Pending Batch Request: {detailData.profile.pendingBatch.name}
                    </span>
                    <div className="flex gap-1.5">
                      <button onClick={() => handleBatchApproval(detailData.student._id, 'approve')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Approve</button>
                      <button onClick={() => handleBatchApproval(detailData.student._id, 'reject')} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold">Reject</button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5">
                    <p className="text-slate-400 font-semibold uppercase text-[10px]">Contact & Personal</p>
                    <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-slate-400" /> {detailData.student.email}</p>
                    <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" /> {detailData.student.phone || 'Not provided'}</p>
                    <p className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-slate-400" /> DOB: {detailData.profile?.dateOfBirth ? new Date(detailData.profile.dateOfBirth).toLocaleDateString() : 'Not set'}</p>
                    <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-slate-400" /> {detailData.profile?.address || 'No address'}, {detailData.profile?.country || 'India'}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5">
                    <p className="text-slate-400 font-semibold uppercase text-[10px]">Academic & Guardian</p>
                    <p><strong>Program:</strong> {detailData.profile?.program?.name || 'Unassigned'}</p>
                    <p><strong>Batch:</strong> {detailData.profile?.batch?.name || 'Unassigned'}</p>
                    <p className="flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-slate-400" /> Guardian: {detailData.profile?.guardianName || 'Not provided'}</p>
                    <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" /> Guardian Phone: {detailData.profile?.guardianPhone || 'Not provided'}</p>
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'courses' && (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {(detailData.enrollments || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">Not enrolled in any courses yet.</p>
                ) : (
                  detailData.enrollments.map((en) => (
                    <div key={en._id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{en.course?.title}</p>
                        <p className="text-xs text-slate-500">{en.course?.code} • {en.course?.duration}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold text-indigo-600">{en.progressPercent || 0}%</span>
                        <div className="w-24 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full mt-1 overflow-hidden">
                          <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${en.progressPercent || 0}%` }} />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'attendance' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
                    <p className="font-bold text-base text-emerald-700">{detailData.attendanceSummary?.present || 0}</p>
                    <p className="text-slate-500">Present</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30">
                    <p className="font-bold text-base text-amber-700">{detailData.attendanceSummary?.late || 0}</p>
                    <p className="text-slate-500">Late</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30">
                    <p className="font-bold text-base text-rose-700">{detailData.attendanceSummary?.absent || 0}</p>
                    <p className="text-slate-500">Absent</p>
                  </div>
                </div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {(detailData.attendanceSummary?.history || []).length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-3">No attendance records yet.</p>
                  ) : (
                    detailData.attendanceSummary.history.map((h) => (
                      <div key={h._id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-semibold">{h.classTitle}</p>
                          <p className="text-[11px] text-slate-400">{h.courseTitle} • {new Date(h.date).toLocaleDateString()}</p>
                        </div>
                        <StatusBadge status={h.status} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {detailTab === 'submissions' && (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {(detailData.submissions || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No assignment submissions yet.</p>
                ) : (
                  detailData.submissions.map((s) => (
                    <div key={s._id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{s.assignment?.title || 'Assignment'}</p>
                        <p className="text-slate-500">Submitted {new Date(s.submittedAt).toLocaleDateString()}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {typeof s.marks === 'number' && (
                          <span className="font-bold text-indigo-600">{s.marks}/{s.assignment?.maxMarks || 100}</span>
                        )}
                        <StatusBadge status={s.status} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'payments' && (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {(detailData.payments || []).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No payment records for this student.</p>
                ) : (
                  detailData.payments.map((p) => (
                    <div key={p._id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{p.course?.title || 'General Fee'}</p>
                        <p className="text-slate-500">Paid ₹{(p.paidAmount || 0).toLocaleString()} / ₹{(p.amount || 0).toLocaleString()} {p.transactionRef ? `• ${p.transactionRef}` : ''}</p>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => { setDetailOpen(false); openEdit({ ...detailData.student, profile: detailData.profile }); }}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Edit2 className="w-3.5 h-3.5" /> Edit Student
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Student' : 'Add New Student'} maxWidth="max-w-2xl">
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date of Birth</label>
              <input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            {!editing ? (
              <div>
                <label className="block text-xs font-semibold mb-1">Password</label>
                <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold mb-1 flex items-center gap-1"><KeyRound className="w-3 h-3" /> Reset Password</label>
                <input type="password" minLength={6} value={form.resetPassword} onChange={(e) => setForm({ ...form, resetPassword: e.target.value })} placeholder="Leave blank to keep" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Guardian Name</label>
              <input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Guardian Phone</label>
              <input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Program</label>
              <select value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Program</option>
                {programs.map((p) => (
                  <option key={p._id} value={p._id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Batch</label>
              <select value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">Select Batch</option>
                {batches.map((b) => (
                  <option key={b._id} value={b._id}>{b.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Assign Courses</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
              {courses.map((c) => (
                <label key={c._id} className="flex items-center gap-2 text-xs p-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input type="checkbox" checked={form.courseIds.includes(c._id)} onChange={() => toggleCourse(c._id)} />
                  <span className="truncate">{c.title}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Student</button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(confirmDeactivate)}
        onClose={() => setConfirmDeactivate(null)}
        onConfirm={handleDeactivate}
        danger
        title="Deactivate Student"
        message={`Are you sure you want to deactivate ${confirmDeactivate?.name}? They will no longer be able to log in.`}
        confirmText="Deactivate"
      />
    </div>
  );
};
