import { useEffect, useState } from 'react';
import { Send, Bell } from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, SearchBar, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export const AdminNotifications = () => {
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [batches, setBatches] = useState([]);
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    title: '',
    message: '',
    type: 'announcement',
    targetType: 'all',
    targetRole: 'student',
    targetBatch: '',
    targetCourse: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [nRes, bRes, cRes] = await Promise.all([
        api.get('/notifications'),
        api.get('/batches'),
        api.get('/courses'),
      ]);
      setNotifications(nRes.data.notifications || []);
      setBatches(bRes.data.batches || []);
      setCourses(cRes.data.courses || []);
    } catch (err) {
      showToast(err.message || 'Failed to load notifications', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    try {
      await api.post('/notifications', form);
      showToast('Announcement broadcasted!');
      setForm({ title: '', message: '', type: 'announcement', targetType: 'all', targetRole: 'student', targetBatch: '', targetCourse: '' });
      load();
    } catch (err) {
      showToast(err.message || 'Failed to send notification', 'error');
    }
  };

  const filtered = notifications.filter((n) =>
    !search ||
    (n.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (n.message || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <DashboardCard title="Send Announcement" subtitle="Broadcast notifications across RUZANN">
        <form onSubmit={handleSend} className="space-y-4">
          <input required placeholder="Announcement Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <div className="grid grid-cols-2 gap-2.5">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="announcement">Announcement</option>
              <option value="reminder">Reminder</option>
              <option value="alert">Alert</option>
              <option value="class">Class Update</option>
              <option value="assignment">Assignment</option>
            </select>
            <select value={form.targetType} onChange={(e) => setForm({ ...form, targetType: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="all">All Users</option>
              <option value="role">Specific Role</option>
              <option value="batch">Specific Batch</option>
              <option value="course">Specific Course</option>
            </select>
          </div>

          {form.targetType === 'role' && (
            <select value={form.targetRole} onChange={(e) => setForm({ ...form, targetRole: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="student">All Students</option>
              <option value="teacher">All Teachers</option>
            </select>
          )}
          {form.targetType === 'batch' && (
            <select required value={form.targetBatch} onChange={(e) => setForm({ ...form, targetBatch: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Batch</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          )}
          {form.targetType === 'course' && (
            <select required value={form.targetCourse} onChange={(e) => setForm({ ...form, targetCourse: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
          )}

          <textarea required rows={4} placeholder="Write announcement message..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2">
            <Send className="w-4 h-4" /> Broadcast
          </button>
        </form>
      </DashboardCard>

      <DashboardCard title="Sent & Platform Notifications" className="lg:col-span-2">
        <div className="mb-4">
          <SearchBar value={search} onChange={setSearch} placeholder="Search notifications..." />
        </div>
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : filtered.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">No notifications found.</p>
        ) : (
          <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
            {filtered.map((n) => (
              <div key={n._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-start gap-3">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">{n.title}</h4>
                    <span className="text-[11px] text-slate-400 shrink-0">{new Date(n.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                    <span>{n.type}</span>
                    <span>•</span>
                    <span>Target: {n.targetType === 'role' ? n.targetRole : n.targetType}</span>
                  </div>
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
