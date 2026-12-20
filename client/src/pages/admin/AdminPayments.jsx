import { useEffect, useState } from 'react';
import { Plus, Edit2, IndianRupee, CheckCircle2, Clock } from 'lucide-react';
import api from '../../api/axios';
import { DataTable, SearchBar, FilterDropdown, Modal, StatCard, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const emptyForm = {
  student: '',
  course: '',
  batch: '',
  amount: 0,
  paidAmount: 0,
  status: 'pending',
  paymentMethod: 'Manual / Bank Transfer',
  transactionRef: '',
  notes: '',
};

export const AdminPayments = () => {
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, sRes, cRes, bRes] = await Promise.all([
        api.get('/admin/payments', { params: statusFilter ? { status: statusFilter } : {} }),
        api.get('/students', { params: { limit: 500 } }),
        api.get('/courses'),
        api.get('/batches'),
      ]);
      setPayments(pRes.data.payments || []);
      setStudents(sRes.data.students || []);
      setCourses(cRes.data.courses || []);
      setBatches(bRes.data.batches || []);
    } catch (err) {
      showToast(err.message || 'Failed to load payment records', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      student: p.student?._id || '',
      course: p.course?._id || '',
      batch: p.batch?._id || '',
      amount: p.amount || 0,
      paidAmount: p.paidAmount || 0,
      status: p.status || 'pending',
      paymentMethod: p.paymentMethod || 'Manual / Bank Transfer',
      transactionRef: p.transactionRef || '',
      notes: p.notes || '',
    });
    setOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        course: form.course || undefined,
        batch: form.batch || undefined,
        ...(form.status === 'paid' ? { paidAt: new Date() } : {}),
      };
      if (editing) {
        await api.put(`/admin/payments/${editing._id}`, payload);
        showToast('Payment record updated');
      } else {
        await api.post('/admin/payments', payload);
        showToast('Payment record added');
      }
      setOpen(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to save payment', 'error');
    }
  };

  const filtered = payments.filter((p) => {
    if (!search) return true;
    const text = `${p.student?.name || ''} ${p.student?.email || ''} ${p.course?.title || ''} ${p.transactionRef || ''}`.toLowerCase();
    return text.includes(search.toLowerCase());
  });

  const totalBilled = payments.reduce((s, p) => s + (p.amount || 0), 0);
  const totalCollected = payments.reduce((s, p) => s + (p.paidAmount || 0), 0);
  const totalPending = payments.reduce((s, p) => s + Math.max(0, (p.amount || 0) - (p.paidAmount || 0)), 0);

  const columns = [
    {
      key: 'student',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{r.student?.name || '—'}</p>
          <p className="text-xs text-slate-400">{r.student?.email || ''}</p>
        </div>
      ),
    },
    { key: 'course', header: 'Course', render: (r) => r.course?.title || r.batch?.name || 'General Fee' },
    { key: 'amount', header: 'Total Fee', render: (r) => `₹${(r.amount || 0).toLocaleString()}` },
    { key: 'paid', header: 'Paid', render: (r) => `₹${(r.paidAmount || 0).toLocaleString()}` },
    { key: 'balance', header: 'Balance', render: (r) => `₹${Math.max(0, (r.amount || 0) - (r.paidAmount || 0)).toLocaleString()}` },
    { key: 'ref', header: 'Reference', render: (r) => <span className="font-mono text-xs">{r.transactionRef || '—'}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <button onClick={() => openEdit(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600" title="Edit / Update Payment">
          <Edit2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg">Fee & Payment Records</h2>
          <p className="text-xs text-slate-500">Track student course fees, references, and outstanding balances</p>
        </div>
        <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0">
          <Plus className="w-4 h-4" /> Record Payment
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Billed" value={`₹${totalBilled.toLocaleString()}`} icon={IndianRupee} color="indigo" />
        <StatCard title="Total Collected" value={`₹${totalCollected.toLocaleString()}`} icon={CheckCircle2} color="emerald" />
        <StatCard title="Outstanding Balance" value={`₹${totalPending.toLocaleString()}`} icon={Clock} color="amber" />
      </div>

      <div className="flex flex-col sm:flex-row gap-3 max-w-xl">
        <SearchBar value={search} onChange={setSearch} placeholder="Search student, course, or ref..." className="flex-1" />
        <FilterDropdown
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: '', label: 'All Statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'partial', label: 'Partial' },
            { value: 'paid', label: 'Paid' },
            { value: 'overdue', label: 'Overdue' },
            { value: 'waived', label: 'Waived' },
          ]}
        />
      </div>

      {loading ? <LoadingSkeleton rows={4} /> : <DataTable columns={columns} data={filtered} />}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Update Payment Record' : 'Record Payment Entry'}>
        <form onSubmit={handleSave} className="space-y-4">
          <select required disabled={Boolean(editing)} value={form.student} onChange={(e) => setForm({ ...form, student: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="">Select Student</option>
            {students.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.email})</option>)}
          </select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Course (optional)</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
            <select value={form.batch} onChange={(e) => setForm({ ...form, batch: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Batch (optional)</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Total Fee (INR)</label>
              <input type="number" min={0} required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Paid Amount (INR)</label>
              <input type="number" min={0} required value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="pending">Pending</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="waived">Waived</option>
            </select>
            <input placeholder="Method (UPI / Card / Cash)" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input placeholder="Transaction Ref" value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <textarea rows={2} placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Record</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
