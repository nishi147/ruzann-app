import { useEffect, useMemo, useState } from 'react';
import {
  MessageCircle,
  Send,
  CheckCircle2,
  CheckCheck,
  AlertTriangle,
  Search,
  Plus,
  Trash2,
  Clock,
  Users,
  WifiOff,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, StatCard, StatusBadge, Modal, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const TABS = [
  { id: 'send', label: 'Send Message' },
  { id: 'history', label: 'Message History' },
  { id: 'templates', label: 'Templates' },
  { id: 'consent', label: 'Consent & Preferences' },
];

const MESSAGE_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'image', label: 'Image' },
  { value: 'document', label: 'Document' },
  { value: 'audio', label: 'Audio' },
  { value: 'video', label: 'Video' },
  { value: 'media_urls', label: 'Multiple Media URLs' },
  { value: 'location', label: 'Location' },
];

const TARGET_TYPES = [
  { value: 'single', label: 'Single User' },
  { value: 'selected', label: 'Selected Recipients' },
  { value: 'batch', label: 'Entire Batch' },
  { value: 'all_students', label: 'All Students' },
  { value: 'all_teachers', label: 'All Teachers' },
  { value: 'all', label: 'Everyone (Students + Teachers)' },
  { value: 'manual_phone', label: 'Direct Phone Number' },
];

export const AdminWhatsApp = () => {
  const { showToast } = useToast();
  const [tab, setTab] = useState('send');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters for logs & recipient search
  const [logStatus, setLogStatus] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Compose state
  const [targetType, setTargetType] = useState('single');
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualName, setManualName] = useState('');
  const [messageType, setMessageType] = useState('text');
  const [text, setText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaUrlsRaw, setMediaUrlsRaw] = useState('');
  const [filename, setFilename] = useState('');
  const [location, setLocation] = useState({ latitude: '', longitude: '', name: '', address: '' });
  const [templateName, setTemplateName] = useState('');
  const [sending, setSending] = useState(false);

  // Bulk confirmation state
  const [bulkConfirm, setBulkConfirm] = useState(null);

  // Template create state
  const [tplForm, setTplForm] = useState({ name: '', category: 'announcement', messageType: 'text', body: '' });
  const [savingTpl, setSavingTpl] = useState(false);
  const [dispatchingReminders, setDispatchingReminders] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/whatsapp/overview', {
        params: {
          status: logStatus !== 'all' ? logStatus : undefined,
          search: logSearch || undefined,
        },
      });
      setData(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load WhatsApp management hub', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [logStatus, logSearch]);

  const users = data?.users || [];
  const batches = data?.batches || [];
  const logs = data?.logs || [];
  const templates = data?.templates || [];
  const config = data?.config || {};
  const stats = data?.stats || {};

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!userSearch.trim()) return true;
      const q = userSearch.toLowerCase();
      return (
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.phone?.toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, userSearch]);

  const toggleRecipient = (id) => {
    if (targetType === 'single') {
      setSelectedIds([id]);
    } else {
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  };

  const applyTemplate = (tplId) => {
    const t = templates.find((item) => item._id === tplId);
    if (!t) {
      setTemplateName('');
      return;
    }
    setTemplateName(t.name);
    setMessageType(t.messageType || 'text');
    setText(t.body || '');
  };

  const buildPayload = (confirmBulk = false) => ({
    targetType,
    recipientIds: selectedIds,
    batchId,
    manualPhone,
    manualName,
    messageType,
    text,
    mediaUrl,
    mediaUrls: mediaUrlsRaw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
    filename,
    location:
      messageType === 'location'
        ? {
            latitude: Number(location.latitude),
            longitude: Number(location.longitude),
            name: location.name,
            address: location.address,
          }
        : null,
    templateName,
    confirmBulk,
  });

  const handleSend = async (e, confirmBulk = false) => {
    if (e?.preventDefault) e.preventDefault();
    setSending(true);
    try {
      const { data: res } = await api.post('/whatsapp/send', buildPayload(confirmBulk));
      showToast(`Processed ${res.totalRecipients} recipient(s) — Sent: ${res.sentCount}, Failed: ${res.failedCount}`);
      setBulkConfirm(null);
      setText('');
      setMediaUrl('');
      setMediaUrlsRaw('');
      setFilename('');
      load();
    } catch (err) {
      if (err.response?.data?.requiresConfirmation) {
        setBulkConfirm(err.response.data.recipientCount);
      } else {
        showToast(err.response?.data?.message || err.message || 'Send failed', 'error');
      }
    } finally {
      setSending(false);
    }
  };

  const handleDispatchReminders = async () => {
    setDispatchingReminders(true);
    try {
      const { data: res } = await api.post('/whatsapp/reminders/dispatch');
      showToast(
        `Reminders checked: ${res.upcomingClassesChecked} class(es), ${res.upcomingAssignmentsChecked} assignment(s). Sent ${res.classRemindersSent + res.assignmentRemindersSent} WhatsApp notification(s).`
      );
      load();
    } catch (err) {
      showToast(err.message || 'Failed to dispatch reminders', 'error');
    } finally {
      setDispatchingReminders(false);
    }
  };

  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    setSavingTpl(true);
    try {
      await api.post('/whatsapp/templates', tplForm);
      showToast('Template saved');
      setTplForm({ name: '', category: 'announcement', messageType: 'text', body: '' });
      load();
    } catch (err) {
      showToast(err.message || 'Failed to create template', 'error');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async (id) => {
    try {
      await api.delete(`/whatsapp/templates/${id}`);
      showToast('Template deleted');
      load();
    } catch (err) {
      showToast(err.message || 'Failed to delete template', 'error');
    }
  };

  const updateConsent = async (u, nextOptIn, nextPrefs) => {
    try {
      await api.put('/whatsapp/preferences', {
        userId: u._id,
        whatsappOptIn: nextOptIn,
        whatsappPreferences: nextPrefs,
      });
      showToast(`Updated WhatsApp preferences for ${u.name}`);
      load();
    } catch (err) {
      showToast(err.message || 'Failed to update preferences', 'error');
    }
  };

  if (loading && !data) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-[#101828] dark:text-white flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-[#583BFF]" /> WhatsApp Notification Center (ZoMo API)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            WABA: <strong>{config.wabaName || 'Ruzann'}</strong> • Sender: <strong>{config.senderNumber || '+91 99605 59894'}</strong> • Endpoint: <code>{config.baseUrl}{config.sendEndpoint}</code>
          </p>
        </div>
        <button
          onClick={handleDispatchReminders}
          disabled={dispatchingReminders}
          className="px-4 py-2.5 rounded-xl bg-[#583BFF] hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 shrink-0"
        >
          <Clock className="w-4 h-4" />
          {dispatchingReminders ? 'Dispatching...' : 'Send Class & Deadline Reminders'}
        </button>
      </div>

      {!config.configured && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">ZoMo API Key Not Configured</p>
            <p className="mt-0.5">
              Set <code>ZOMO_API_KEY</code> in backend environment variables (and Vercel project environment variables). Any sends attempted before configuration are honestly recorded as failed/unconfigured in message history.
            </p>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard title="Messages Sent" value={stats.totalSent || 0} icon={Send} color="indigo" />
        <StatCard title="Delivered" value={stats.deliveredCount || 0} icon={CheckCircle2} color="emerald" />
        <StatCard title="Read" value={stats.readCount || 0} icon={CheckCheck} color="violet" />
        <StatCard title="Failed" value={stats.failedCount || 0} icon={AlertTriangle} color="rose" />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              tab === t.id
                ? 'bg-[#583BFF] text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'send' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <DashboardCard title="Compose WhatsApp Message" className="lg:col-span-3">
            <form onSubmit={(e) => handleSend(e, false)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Recipient Targeting</label>
                  <select
                    value={targetType}
                    onChange={(e) => {
                      setTargetType(e.target.value);
                      setSelectedIds([]);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {TARGET_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Message Type (ZoMo)</label>
                  <select
                    value={messageType}
                    onChange={(e) => setMessageType(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {MESSAGE_TYPES.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {targetType === 'batch' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">Select Batch</label>
                  <select
                    required
                    value={batchId}
                    onChange={(e) => setBatchId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="">Choose batch...</option>
                    {batches.map((b) => (
                      <option key={b._id} value={b._id}>{b.name} ({b.students?.length || 0} students)</option>
                    ))}
                  </select>
                </div>
              )}

              {targetType === 'manual_phone' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Phone (+919876543210)"
                    value={manualPhone}
                    onChange={(e) => setManualPhone(e.target.value)}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    placeholder="Recipient Name (Optional)"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">Load From Saved Template (Optional)</label>
                <select
                  onChange={(e) => applyTemplate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">Custom message</option>
                  {templates.map((tpl) => (
                    <option key={tpl._id} value={tpl._id}>{tpl.name} ({tpl.messageType})</option>
                  ))}
                </select>
              </div>

              {['image', 'document', 'audio', 'video'].includes(messageType) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Public HTTPS Media URL"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  {messageType === 'document' && (
                    <input
                      placeholder="Filename (e.g. schedule.pdf)"
                      value={filename}
                      onChange={(e) => setFilename(e.target.value)}
                      className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  )}
                </div>
              )}

              {messageType === 'media_urls' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">Media URLs (One HTTPS URL per line)</label>
                  <textarea
                    required
                    rows={3}
                    value={mediaUrlsRaw}
                    onChange={(e) => setMediaUrlsRaw(e.target.value)}
                    placeholder="https://example.com/file1.jpg&#10;https://example.com/file2.pdf"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              )}

              {messageType === 'location' && (
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Latitude"
                    value={location.latitude}
                    onChange={(e) => setLocation({ ...location, latitude: e.target.value })}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    required
                    placeholder="Longitude"
                    value={location.longitude}
                    onChange={(e) => setLocation({ ...location, longitude: e.target.value })}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    placeholder="Place Name"
                    value={location.name}
                    onChange={(e) => setLocation({ ...location, name: e.target.value })}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    placeholder="Address"
                    value={location.address}
                    onChange={(e) => setLocation({ ...location, address: e.target.value })}
                    className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">
                  {messageType === 'text' ? 'Message Body (supports {{name}})' : 'Caption / Notes (Optional)'}
                </label>
                <textarea
                  required={messageType === 'text'}
                  rows={4}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write your WhatsApp message..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <button
                type="submit"
                disabled={sending}
                className="px-5 py-2.5 rounded-xl bg-[#583BFF] hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {sending ? 'Sending...' : 'Send via ZoMo WhatsApp'}
              </button>
            </form>
          </DashboardCard>

          <DashboardCard title="Select Recipients" subtitle={`${selectedIds.length} selected`} className="lg:col-span-2">
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name or phone..."
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="all">All Roles</option>
                  <option value="student">Students</option>
                  <option value="teacher">Teachers</option>
                </select>
              </div>

              <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
                {filteredUsers.map((u) => {
                  const checked = selectedIds.includes(u._id);
                  const disabled = !['single', 'selected'].includes(targetType);
                  return (
                    <label
                      key={u._id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs cursor-pointer transition ${
                        checked
                          ? 'border-[#583BFF] bg-[#F5F3FF] dark:bg-indigo-950/30'
                          : 'border-slate-200 dark:border-slate-800'
                      } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type={targetType === 'single' ? 'radio' : 'checkbox'}
                          checked={checked}
                          onChange={() => toggleRecipient(u._id)}
                          disabled={disabled}
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 dark:text-white truncate">{u.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">{u.phone || 'No phone'}</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold capitalize shrink-0">
                        {u.role}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </DashboardCard>
        </div>
      )}

      {tab === 'history' && (
        <DashboardCard title="WhatsApp Delivery & Audit History">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search recipient, phone, or message..."
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <select
                value={logStatus}
                onChange={(e) => setLogStatus(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="all">All Statuses</option>
                <option value="sent">Sent</option>
                <option value="delivered">Delivered</option>
                <option value="read">Read</option>
                <option value="failed">Failed</option>
                <option value="skipped">Skipped</option>
              </select>
            </div>

            {logs.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No WhatsApp message logs match your filters.</p>
            ) : (
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
                {logs.map((log) => (
                  <div key={log._id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={log.status} />
                        <span className="font-bold text-slate-900 dark:text-white">{log.recipientName || 'Recipient'}</span>
                        <span className="text-slate-400 font-mono">{log.recipientPhone}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold uppercase">{log.messageType}</span>
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">{log.category}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{log.content}</p>
                      {log.errorMessage && (
                        <p className="text-[11px] text-rose-600 font-medium">Error: {log.errorMessage}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0 text-[11px] text-slate-400">
                      <p>{new Date(log.createdAt).toLocaleString()}</p>
                      {log.messageId && <p className="font-mono text-[10px]">ID: {log.messageId}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DashboardCard>
      )}

      {tab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <DashboardCard title="Create Message Template">
            <form onSubmit={handleCreateTemplate} className="space-y-3">
              <input
                required
                placeholder="Template Name (e.g. Exam Reminder)"
                value={tplForm.name}
                onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={tplForm.category}
                  onChange={(e) => setTplForm({ ...tplForm, category: e.target.value })}
                  className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="class">Class</option>
                  <option value="assignment">Assignment</option>
                  <option value="announcement">Announcement</option>
                  <option value="reminder">Reminder</option>
                  <option value="other">Other</option>
                </select>
                <select
                  value={tplForm.messageType}
                  onChange={(e) => setTplForm({ ...tplForm, messageType: e.target.value })}
                  className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  {MESSAGE_TYPES.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={4}
                placeholder="Hello {{name}}, ..."
                value={tplForm.body}
                onChange={(e) => setTplForm({ ...tplForm, body: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                disabled={savingTpl}
                className="px-4 py-2 rounded-xl bg-[#583BFF] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Save Template
              </button>
            </form>
          </DashboardCard>

          <DashboardCard title="Saved Templates">
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
              {templates.map((tpl) => (
                <div key={tpl._id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-[#583BFF]" />
                      <span className="font-bold text-slate-900 dark:text-white">{tpl.name}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] capitalize">{tpl.category}</span>
                    </div>
                    <button
                      onClick={() => handleDeleteTemplate(tpl._id)}
                      className="p-1 rounded-lg text-rose-600 hover:bg-rose-50"
                      title="Delete template"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{tpl.body}</p>
                </div>
              ))}
            </div>
          </DashboardCard>
        </div>
      )}

      {tab === 'consent' && (
        <DashboardCard title="User Consent & Notification Preferences" subtitle="Manage WhatsApp opt-in and topic subscriptions">
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search students or teachers..."
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {filteredUsers.map((u) => {
                const prefs = u.whatsappPreferences || { classes: true, assignments: true, announcements: true };
                return (
                  <div key={u._id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {u.name} <span className="capitalize font-normal text-slate-500">({u.role})</span>
                      </p>
                      <p className="text-[11px] text-slate-400">{u.phone || 'No phone number'} • {u.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={u.whatsappOptIn !== false}
                          onChange={(e) => updateConsent(u, e.target.checked, prefs)}
                        />
                        Master Opt-In
                      </label>
                      {['classes', 'assignments', 'announcements'].map((k) => (
                        <label key={k} className="inline-flex items-center gap-1 capitalize text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={u.whatsappOptIn === false}
                            checked={prefs[k] !== false}
                            onChange={(e) => updateConsent(u, u.whatsappOptIn !== false, { ...prefs, [k]: e.target.checked })}
                          />
                          {k}
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </DashboardCard>
      )}

      {/* Bulk Send Safe Confirmation Modal */}
      <Modal
        open={Boolean(bulkConfirm)}
        onClose={() => setBulkConfirm(null)}
        title="Confirm Bulk WhatsApp Broadcast"
        subtitle="Safe bulk-send check before dispatching via ZoMo API"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-amber-800 dark:text-amber-200">
            <Users className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              You are about to send a <strong>{messageType}</strong> WhatsApp message to <strong>{bulkConfirm}</strong> recipient(s) through WABA <strong>{config.wabaName || 'Ruzann'}</strong>. Users who opted out are automatically skipped for automated events; manual broadcasts send only to valid international numbers.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setBulkConfirm(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold">Cancel</button>
            <button
              onClick={() => handleSend(null, true)}
              disabled={sending}
              className="px-4 py-2 rounded-xl bg-[#583BFF] text-white font-semibold inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" /> Confirm & Send ({bulkConfirm})
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
