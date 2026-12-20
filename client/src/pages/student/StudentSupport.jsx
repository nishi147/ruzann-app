import { useEffect, useState } from 'react';
import { Send, HelpCircle } from 'lucide-react';
import api from '../../api/axios';
import { DashboardCard, StatusBadge, LoadingSkeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

const faqs = [
  { q: 'How do I join a live class?', a: 'Go to My Classes or Timetable and click the "Join Live" button next to your scheduled session.' },
  { q: 'Can I submit an assignment after the deadline?', a: 'Late submissions are only accepted if your teacher has enabled late submissions for that assignment.' },
  { q: 'How do I download my course certificate?', a: 'Once your course is completed and issued by the admin, visit the Certificates page to download the PDF.' },
];

export const StudentSupport = () => {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ subject: '', category: 'academic', priority: 'medium', message: '' });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/support');
      setTickets(data.tickets || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/support', form);
      showToast('Support ticket submitted');
      setForm({ subject: '', category: 'academic', priority: 'medium', message: '' });
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardCard title="Frequently Asked Questions">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {faqs.map((f, i) => (
            <div key={i} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5">
              <p className="text-sm font-bold flex items-center gap-1.5 text-indigo-600"><HelpCircle className="w-4 h-4 shrink-0" /> {f.q}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </DashboardCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DashboardCard title="Raise Support Request">
          <form onSubmit={handleSubmit} className="space-y-4">
            <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="academic">Academic</option>
                <option value="technical">Technical</option>
                <option value="billing">Billing / Fees</option>
                <option value="account">Account</option>
                <option value="other">Other</option>
              </select>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>
            <textarea required rows={3} placeholder="Describe your issue..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2">
              <Send className="w-4 h-4" /> Submit Ticket
            </button>
          </form>
        </DashboardCard>

        <DashboardCard title="My Support Tickets">
          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : tickets.length === 0 ? (
            <p className="text-xs text-slate-500">You have not raised any support tickets.</p>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div key={t._id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold">{t.subject}</h4>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{t.message}</p>
                  {(t.replies || []).map((r, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 text-xs">
                      <span className="font-bold">{r.sender?.name || 'Support'}: </span>{r.message}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </DashboardCard>
      </div>
    </div>
  );
};
