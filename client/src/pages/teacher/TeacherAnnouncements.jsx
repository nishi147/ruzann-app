import { useEffect, useState } from 'react';
import { Send, Megaphone } from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const TeacherAnnouncements = () => {
  const { showToast } = useToast();
  const [batches, setBatches] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: '', message: '', targetBatch: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [bRes, nRes] = await Promise.all([api.get('/teachers/me/batches'), api.get('/notifications')]);
      setBatches(bRes.data.batches || []);
      setNotifications(nRes.data.notifications || []);
      if (!form.targetBatch && bRes.data.batches?.[0]) {
        setForm((f) => ({ ...f, targetBatch: bRes.data.batches[0]._id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handlePublish = async (e) => {
    e.preventDefault();
    try {
      await api.post('/notifications', {
        title: form.title,
        message: form.message,
        type: 'announcement',
        targetType: 'batch',
        targetBatch: form.targetBatch,
      });
      showToast('Announcement sent to batch');
      setForm({ ...form, title: '', message: '' });
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <DashboardCard title="Publish Batch Announcement">
        <form onSubmit={handlePublish} className="space-y-4">
          <select required value={form.targetBatch} onChange={(e) => setForm({ ...form, targetBatch: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="">Select Batch</option>
            {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
          <input required placeholder="Announcement Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <textarea required rows={4} placeholder="Message for students..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2">
            <Send className="w-4 h-4" /> Publish Announcement
          </button>
        </form>
      </DashboardCard>

      <DashboardCard title="Recent Announcements & Alerts" className="lg:col-span-2">
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div key={n._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-start gap-3">
                <Megaphone className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold">{n.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </DashboardCard>
    </div>
  );
};
