import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Info, AlertTriangle, Megaphone } from 'lucide-react';
import api from '../../api/axios';
import { LoadingSkeleton, EmptyState } from '../../components/ui';

const typeConfig = {
  announcement: { icon: Megaphone, color: 'text-[#583BFF] bg-[#F6F4FF]' },
  reminder: { icon: Bell, color: 'text-amber-600 bg-amber-50' },
  alert: { icon: AlertTriangle, color: 'text-rose-600 bg-rose-50' },
  info: { icon: Info, color: 'text-sky-600 bg-sky-50' },
  default: { icon: Bell, color: 'text-slate-500 bg-slate-100' },
};

export const StudentNotifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/notifications')
      .then((res) => setNotifications(res.data.notifications || []))
      .finally(() => setLoading(false));
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-lg text-[#101828] dark:text-white">Notifications</h2>
          {unreadCount > 0 && (
            <p className="text-xs text-slate-500">{unreadCount} unread</p>
          )}
        </div>
        {unreadCount > 0 && (
          <button className="text-xs font-semibold text-[#583BFF] px-3 py-1.5 rounded-xl bg-[#F6F4FF]">
            Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : notifications.length === 0 ? (
        <EmptyState title="No notifications" description="You're all caught up! Announcements and reminders will appear here." />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => {
            const cfg = typeConfig[n.type] || typeConfig.default;
            const Icon = cfg.icon;
            return (
              <div
                key={n._id}
                className={`rounded-2xl border p-4 flex items-start gap-3 transition ${
                  !n.read
                    ? 'bg-[#F6F4FF] dark:bg-indigo-950/20 border-[#583BFF]/20'
                    : 'bg-white dark:bg-slate-900 border-[#E4E7EC] dark:border-slate-800'
                }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cfg.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display font-bold text-sm text-[#101828] dark:text-white leading-tight">{n.title}</p>
                    {!n.read && (
                      <span className="w-2 h-2 rounded-full bg-[#583BFF] mt-1 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{n.message}</p>
                  <p className="text-[10px] text-slate-400 mt-1.5">
                    {new Date(n.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
