import { useEffect, useState } from 'react';
import { Save, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, Modal, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

export const AdminSettings = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  // Support ticket detail & reply modal
  const [activeTicket, setActiveTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState('in_progress');

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, tRes] = await Promise.all([api.get('/admin/settings'), api.get('/admin/support')]);
      setSettings(sRes.data.settings);
      setTickets(tRes.data.tickets || []);
    } catch (err) {
      showToast(err.message || 'Failed to load settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', settings);
      showToast('Platform settings saved');
    } catch (err) {
      showToast(err.message || 'Failed to save settings', 'error');
    }
  };

  const openTicket = (t) => {
    setActiveTicket(t);
    setReplyText('');
    setReplyStatus(t.status || 'in_progress');
  };

  const handleTicketReply = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put(`/admin/support/${activeTicket._id}`, {
        message: replyText.trim() || undefined,
        status: replyStatus,
      });
      showToast('Ticket updated');
      setActiveTicket(data.ticket);
      setReplyText('');
      load();
    } catch (err) {
      showToast(err.message || 'Failed to update ticket', 'error');
    }
  };

  const resolveTicket = async (id) => {
    try {
      await api.put(`/admin/support/${id}`, { status: 'resolved', message: 'Marked resolved by Super Admin.' });
      showToast('Ticket resolved');
      load();
    } catch (err) {
      showToast(err.message || 'Failed to resolve ticket', 'error');
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-6">
      {/* Super Admin Account Info Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#583BFF] to-indigo-600 p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">Signed in as Super Admin</p>
            <p className="font-display font-bold text-lg">{user?.name}</p>
            <p className="text-xs text-white/80">{user?.email}</p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold self-start sm:self-center">Full System Control</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DashboardCard title="Platform Configuration" subtitle="General, registration, and notification controls">
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Platform Name</label>
              <input value={settings?.platformName || ''} onChange={(e) => setSettings({ ...settings, platformName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Contact Email</label>
                <input value={settings?.contactEmail || ''} onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Contact Phone</label>
                <input value={settings?.contactPhone || ''} onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-xs font-semibold">Allow Student Self-Registration</span>
                <input type="checkbox" checked={Boolean(settings?.allowStudentRegistration)} onChange={(e) => setSettings({ ...settings, allowStudentRegistration: e.target.checked })} />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-xs font-semibold">Allow Teacher Self-Registration</span>
                <input type="checkbox" checked={Boolean(settings?.allowTeacherRegistration)} onChange={(e) => setSettings({ ...settings, allowTeacherRegistration: e.target.checked })} />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-xs font-semibold">Email Notifications Enabled</span>
                <input type="checkbox" checked={Boolean(settings?.emailNotificationsEnabled)} onChange={(e) => setSettings({ ...settings, emailNotificationsEnabled: e.target.checked })} />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-xs font-semibold">WhatsApp Monitoring Notifications (Opt-in Users Only)</span>
                <input type="checkbox" checked={Boolean(settings?.whatsappNotificationsEnabled)} onChange={(e) => setSettings({ ...settings, whatsappNotificationsEnabled: e.target.checked })} />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                <span className="text-xs font-semibold">Allow Teachers to Cancel Scheduled Classes Directly</span>
                <input type="checkbox" checked={settings?.teachersCanCancelClasses !== false} onChange={(e) => setSettings({ ...settings, teachersCanCancelClasses: e.target.checked })} />
              </label>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold block">Technical Interruption Grace Period (Minutes)</span>
                  <span className="text-[11px] text-slate-400">Reconnection gaps shorter than this window are credited</span>
                </div>
                <input
                  type="number"
                  min={0}
                  max={15}
                  value={settings?.technicalGracePeriodMinutes ?? 2}
                  onChange={(e) => setSettings({ ...settings, technicalGracePeriodMinutes: Number(e.target.value) })}
                  className="w-20 px-2.5 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-semibold"
                />
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold block">Tutor Cancellation Rule (Hours)</span>
                  <span className="text-[11px] text-slate-400">Cancellations under this notice window are flagged for Admin review</span>
                </div>
                <input
                  type="number"
                  min={1}
                  max={72}
                  value={settings?.cancellationNoticeHours ?? 4}
                  onChange={(e) => setSettings({ ...settings, cancellationNoticeHours: Number(e.target.value) })}
                  className="w-20 px-2.5 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-semibold"
                />
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold block">Classroom Early Join Window (Minutes)</span>
                  <span className="text-[11px] text-slate-400">How early students can enter scheduled rooms before start</span>
                </div>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={settings?.classroomEarlyJoinMinutes ?? 15}
                  onChange={(e) => setSettings({ ...settings, classroomEarlyJoinMinutes: Number(e.target.value) })}
                  className="w-20 px-2.5 py-1.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-semibold"
                />
              </div>
            </div>

            <button type="submit" className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
              <Save className="w-4 h-4" /> Save Settings
            </button>
          </form>
        </DashboardCard>

        <DashboardCard title="Support Requests" subtitle="Inspect and reply to student and teacher tickets">
          <div className="space-y-3 max-h-[460px] overflow-y-auto">
            {tickets.length === 0 ? (
              <p className="text-xs text-slate-500">No support tickets found.</p>
            ) : (
              tickets.map((t) => (
                <div key={t._id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{t.subject}</span>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="text-xs text-slate-500">{t.user?.name} ({t.user?.role}) • {t.category} • {t.priority}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{t.message}</p>
                  <div className="flex items-center gap-3 pt-1">
                    <button onClick={() => openTicket(t)} className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" /> View & Reply ({t.replies?.length || 0})
                    </button>
                    {t.status !== 'resolved' && (
                      <button onClick={() => resolveTicket(t._id)} className="text-xs font-semibold text-emerald-600 hover:underline">
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </DashboardCard>
      </div>

      {/* Support Ticket Conversation Modal */}
      <Modal
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title={activeTicket?.subject || 'Support Ticket'}
        subtitle={activeTicket ? `${activeTicket.user?.name} (${activeTicket.user?.email}) • ${activeTicket.category}` : undefined}
      >
        {activeTicket && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-200">{activeTicket.user?.name}</span>
                <StatusBadge status={activeTicket.status} />
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{activeTicket.message}</p>
            </div>

            {(activeTicket.replies || []).length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {activeTicket.replies.map((r, i) => (
                  <div key={i} className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 text-xs">
                    <p className="font-bold text-indigo-700 dark:text-indigo-300">{r.sender?.name || 'Admin'} ({r.sender?.role || 'admin'})</p>
                    <p className="text-slate-700 dark:text-slate-200 mt-0.5">{r.message}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleTicketReply} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold">Status</label>
                <select value={replyStatus} onChange={(e) => setReplyStatus(e.target.value)} className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <textarea rows={3} placeholder="Write reply to user..." value={replyText} onChange={(e) => setReplyText(e.target.value)} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActiveTicket(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Close</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5" /> Update Ticket
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};
