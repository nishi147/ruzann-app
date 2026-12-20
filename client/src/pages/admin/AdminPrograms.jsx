import { useEffect, useState } from 'react';
import { Plus, Layers, Edit2, Trash2, Power, BookOpen, Grid3X3 } from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, Modal, ConfirmationDialog, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const AdminPrograms = () => {
  const { showToast } = useToast();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ name: '', gradeRange: '', description: '', order: 1, isActive: true });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/courses/programs');
      setPrograms(data.programs || []);
    } catch (err) {
      showToast(err.message || 'Failed to load programs', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', gradeRange: '', description: '', order: programs.length + 1, isActive: true });
    setOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || '',
      gradeRange: p.gradeRange || '',
      description: p.description || '',
      order: p.order || 1,
      isActive: p.isActive !== false,
    });
    setOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/courses/programs/${editing._id}`, form);
        showToast('Program updated');
      } else {
        await api.post('/courses/programs', form);
        showToast('Program created');
      }
      setOpen(false);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to save program', 'error');
    }
  };

  const toggleActive = async (p) => {
    try {
      await api.put(`/courses/programs/${p._id}`, { isActive: !p.isActive });
      showToast(`Program ${p.isActive ? 'deactivated' : 'activated'}`);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/courses/programs/${deleteTarget._id}`);
      showToast('Program deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to delete program', 'error');
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">Academic Programs</h2>
          <p className="text-xs text-slate-500">Manage structured grade tracks and learning tiers</p>
        </div>
        <button onClick={openCreate} className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Program
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {programs.map((p) => (
          <DashboardCard key={p._id}>
            <div className="flex items-start justify-between mb-3">
              <div className="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600">
                <Layers className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-1.5">
                <StatusBadge status={p.isActive ? 'active' : 'inactive'} />
                <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600" title="Edit">
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => toggleActive(p)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600" title="Toggle Status">
                  <Power className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => setDeleteTarget(p)} className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600" title="Delete">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <h3 className="font-display font-bold text-slate-900 dark:text-white">{p.name}</h3>
            {p.gradeRange && <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">{p.gradeRange}</p>}
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">{p.description}</p>
            <div className="flex items-center gap-3 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1"><BookOpen className="w-3.5 h-3.5 text-indigo-500" /> {p.courseCount ?? 0} courses</span>
              <span className="inline-flex items-center gap-1"><Grid3X3 className="w-3.5 h-3.5 text-emerald-500" /> {p.batchCount ?? 0} batches</span>
            </div>
          </DashboardCard>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Program' : 'Create Program'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Program Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Competitive Coding Track" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Grade / Target Group</label>
              <input value={form.gradeRange} onChange={(e) => setForm({ ...form, gradeRange: e.target.value })} placeholder="Grades 8–12" className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Display Order</label>
              <input type="number" min={1} value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">{editing ? 'Save Changes' : 'Create'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        danger
        title="Delete Program"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmText="Delete"
      />
    </div>
  );
};
