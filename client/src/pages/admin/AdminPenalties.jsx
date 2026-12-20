import { useEffect, useState } from 'react';
import { ShieldAlert, Plus, Edit2, RotateCcw, History, CheckCircle2, Ban } from 'lucide-react';
import api from '../../api/axios';
import {
  DataTable,
  FilterDropdown,
  Modal,
  StatCard,
  StatusBadge,
  LoadingSkeleton,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const AdminPenalties = () => {
  const { showToast } = useToast();
  const [penalties, setPenalties] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teacherFilter, setTeacherFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create manual penalty modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    teacherId: '',
    classSessionId: '',
    fineAmount: '',
    reason: '',
    adminRemarks: '',
    status: 'approved',
  });

  // Edit / Waive modal
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ fineAmount: 0, reason: '', status: 'approved', adminRemarks: '' });

  // Reverse modal
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');

  // Audit trail modal
  const [auditTarget, setAuditTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/penalties', {
        params: {
          teacherId: teacherFilter || undefined,
          status: statusFilter,
        },
      });
      setPenalties(data.penalties || []);
      setTeachers(data.teachers || []);
      setClasses(data.classes || []);
    } catch (err) {
      showToast(err.message || 'Failed to load penalty records', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [teacherFilter, statusFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/penalties', {
        ...createForm,
        fineAmount: Number(createForm.fineAmount),
      });
      showToast('Manual penalty created');
      setCreateOpen(false);
      setCreateForm({ teacherId: '', classSessionId: '', fineAmount: '', reason: '', adminRemarks: '', status: 'approved' });
      load();
    } catch (err) {
      showToast(err.message || 'Failed to create penalty', 'error');
    }
  };

  const openEdit = (p) => {
    setEditTarget(p);
    setEditForm({
      fineAmount: p.fineAmount || 0,
      reason: p.reason || '',
      status: p.status || 'approved',
      adminRemarks: p.adminRemarks || '',
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/penalties/${editTarget._id}`, editForm);
      showToast('Penalty updated');
      setEditTarget(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to update penalty', 'error');
    }
  };

  const quickWaive = async (p) => {
    try {
      await api.put(`/penalties/${p._id}`, { status: 'waived', adminRemarks: 'Penalty waived by Super Admin' });
      showToast('Penalty waived');
      load();
    } catch (err) {
      showToast(err.message || 'Failed to waive penalty', 'error');
    }
  };

  const handleReverse = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/penalties/${reverseTarget._id}/reverse`, {
        reversalReason: reverseReason || 'Reversed by Super Admin',
      });
      showToast('Penalty reversed');
      setReverseTarget(null);
      setReverseReason('');
      load();
    } catch (err) {
      showToast(err.message || 'Failed to reverse penalty', 'error');
    }
  };

  const totalApprovedAmount = penalties
    .filter((p) => ['approved', 'settled'].includes(p.status))
    .reduce((s, p) => s + (p.fineAmount || 0), 0);
  const waivedOrReversedCount = penalties.filter((p) => ['waived', 'reversed'].includes(p.status)).length;

  const columns = [
    {
      key: 'teacher',
      header: 'Teacher & Class',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{r.teacherId?.name || 'Teacher'}</p>
          <p className="text-xs text-slate-500">{r.classSessionId?.title || 'Class Session'}</p>
          <p className="text-[11px] text-slate-400">{new Date(r.createdAt).toLocaleDateString()}</p>
        </div>
      ),
    },
    { key: 'shortfall', header: 'Shortfall', render: (r) => `${r.shortfallMinutes || 0} mins` },
    {
      key: 'fine',
      header: 'Fine Amount',
      render: (r) => <span className="font-display font-bold text-slate-900 dark:text-white">₹{(r.fineAmount || 0).toLocaleString()}</span>,
    },
    {
      key: 'reason',
      header: 'Reason & Remarks',
      render: (r) => (
        <div className="text-xs max-w-xs">
          <p className="font-medium text-slate-800 dark:text-slate-200">{r.reason}</p>
          {r.adminRemarks && <p className="text-slate-400 truncate">{r.adminRemarks}</p>}
          {r.reversalReason && <p className="text-emerald-600 truncate">Reversed: {r.reversalReason}</p>}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button onClick={() => openEdit(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600" title="Edit / Remarks">
            <Edit2 className="w-4 h-4" />
          </button>
          {['pending', 'approved'].includes(r.status) && (
            <>
              <button onClick={() => quickWaive(r)} className="p-2 rounded-lg hover:bg-indigo-50 text-indigo-600" title="Waive Penalty">
                <Ban className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setReverseTarget(r);
                  setReverseReason('');
                }}
                className="p-2 rounded-lg hover:bg-amber-50 text-amber-600"
                title="Reverse Penalty"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}
          <button onClick={() => setAuditTarget(r)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600" title="Audit Trail">
            <History className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#101828] dark:text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600" /> Penalty History & Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Strictly manual Super Admin decisions with full edit, waive, reverse, and audit trail history.
          </p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0">
          <Plus className="w-4 h-4" /> Record Manual Penalty
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Penalty Records" value={penalties.length} icon={ShieldAlert} color="indigo" />
        <StatCard title="Approved / Settled Total" value={`₹${totalApprovedAmount.toLocaleString()}`} icon={CheckCircle2} color="rose" />
        <StatCard title="Waived / Reversed" value={waivedOrReversedCount} icon={RotateCcw} color="emerald" />
      </div>

      <div className="flex flex-wrap gap-3 max-w-xl">
        <FilterDropdown
          value={teacherFilter}
          onChange={setTeacherFilter}
          className="flex-1 min-w-[180px]"
          options={[
            { value: '', label: 'All Teachers' },
            ...teachers.map((t) => ({ value: t._id, label: t.name })),
          ]}
        />
        <FilterDropdown
          value={statusFilter}
          onChange={setStatusFilter}
          className="flex-1 min-w-[160px]"
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'pending', label: 'Pending' },
            { value: 'approved', label: 'Approved' },
            { value: 'settled', label: 'Settled' },
            { value: 'waived', label: 'Waived' },
            { value: 'reversed', label: 'Reversed' },
          ]}
        />
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <DataTable
          columns={columns}
          data={penalties}
          emptyTitle="No penalty records found"
          emptyDescription="Penalties only appear when explicitly approved by Super Admin."
        />
      )}

      {/* Manual Penalty Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Manually Record Teacher Penalty">
        <form onSubmit={handleCreate} className="space-y-4">
          <select
            required
            value={createForm.teacherId}
            onChange={(e) => setCreateForm({ ...createForm, teacherId: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="">Select Teacher</option>
            {teachers.map((t) => <option key={t._id} value={t._id}>{t.name} ({t.email})</option>)}
          </select>
          <select
            required
            value={createForm.classSessionId}
            onChange={(e) => setCreateForm({ ...createForm, classSessionId: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="">Select Class Session</option>
            {classes
              .filter((c) => !createForm.teacherId || String(c.teacher?._id || c.teacher) === createForm.teacherId)
              .map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title} ({new Date(c.date).toLocaleDateString()} • Shortfall: {c.durationShortfall || 0}m)
                </option>
              ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min={0}
              required
              placeholder="Manual Fine Amount (₹)"
              value={createForm.fineAmount}
              onChange={(e) => setCreateForm({ ...createForm, fineAmount: e.target.value })}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <select
              value={createForm.status}
              onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="settled">Settled</option>
              <option value="waived">Waived</option>
            </select>
          </div>
          <input
            required
            placeholder="Reason for penalty"
            value={createForm.reason}
            onChange={(e) => setCreateForm({ ...createForm, reason: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <textarea
            rows={2}
            placeholder="Admin remarks (optional)"
            value={createForm.adminRemarks}
            onChange={(e) => setCreateForm({ ...createForm, adminRemarks: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Save Penalty</button>
          </div>
        </form>
      </Modal>

      {/* Edit Penalty Modal */}
      <Modal open={Boolean(editTarget)} onClose={() => setEditTarget(null)} title="Edit Penalty Decision">
        <form onSubmit={handleUpdate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Fine Amount (₹)</label>
              <input type="number" min={0} required value={editForm.fineAmount} onChange={(e) => setEditForm({ ...editForm, fineAmount: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Status</label>
              <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="settled">Settled</option>
                <option value="waived">Waived</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reason</label>
            <input required value={editForm.reason} onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Admin Remarks</label>
            <textarea rows={2} value={editForm.adminRemarks} onChange={(e) => setEditForm({ ...editForm, adminRemarks: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Update</button>
          </div>
        </form>
      </Modal>

      {/* Reverse Penalty Modal */}
      <Modal open={Boolean(reverseTarget)} onClose={() => setReverseTarget(null)} title="Reverse Penalty Decision">
        <form onSubmit={handleReverse} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Reversing penalty of <strong>₹{(reverseTarget?.fineAmount || 0).toLocaleString()}</strong> for <strong>{reverseTarget?.teacherId?.name}</strong>.
          </p>
          <textarea
            required
            rows={3}
            placeholder="Reason for reversal..."
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReverseTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold">Confirm Reversal</button>
          </div>
        </form>
      </Modal>

      {/* Audit Trail Modal */}
      <Modal open={Boolean(auditTarget)} onClose={() => setAuditTarget(null)} title="Penalty Audit Trail">
        {auditTarget && (
          <div className="space-y-2.5 max-h-80 overflow-y-auto text-xs">
            {(auditTarget.auditTrail || []).length === 0 ? (
              <p className="text-slate-400">No audit entries logged.</p>
            ) : (
              auditTarget.auditTrail.map((entry, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-0.5">
                  <div className="flex justify-between font-bold">
                    <span>{entry.action}</span>
                    <span>₹{(entry.fineAmount || 0).toLocaleString()} ({entry.status})</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{entry.remarks}</p>
                  <p className="text-[10px] text-slate-400">
                    By {entry.actor?.name || 'Admin'} • {new Date(entry.timestamp).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
