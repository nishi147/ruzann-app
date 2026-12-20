import { useNavigate } from 'react-router-dom';
import {
  Layers, Grid3X3, FileText, Video,
  CreditCard, Award, BarChart2, Bell, Settings, ChevronRight, Activity, ShieldAlert, MessageCircle, CalendarDays, FolderOpen,
} from 'lucide-react';

const MORE_ITEMS = [
  { icon: Layers, label: 'Programs', desc: 'Academic grade tracks', to: '/admin/programs', color: 'bg-indigo-50 text-indigo-600' },
  { icon: Grid3X3, label: 'Batches', desc: 'Manage learning batches & rosters', to: '/admin/batches', color: 'bg-violet-50 text-violet-600' },
  { icon: Video, label: 'Classes & Attendance', desc: 'Schedule sessions & check attendance', to: '/admin/classes', color: 'bg-sky-50 text-sky-600' },
  { icon: CalendarDays, label: 'Class Calendar', desc: 'Google Calendar view, rescheduling & archive', to: '/admin/calendar', color: 'bg-indigo-50 text-indigo-600' },
  { icon: FolderOpen, label: 'Study Materials', desc: 'Review, approve & publish teacher materials', to: '/admin/materials', color: 'bg-violet-50 text-violet-600' },
  { icon: Activity, label: 'Class Monitoring', desc: 'Teacher duration & shortfall reports', to: '/admin/monitoring', color: 'bg-indigo-50 text-indigo-600' },
  { icon: ShieldAlert, label: 'Penalty Management', desc: 'Manual penalty history & reversals', to: '/admin/penalties', color: 'bg-rose-50 text-rose-600' },
  { icon: FileText, label: 'Assignments', desc: 'All tasks & grade submissions', to: '/admin/assignments', color: 'bg-amber-50 text-amber-600' },
  { icon: CreditCard, label: 'Payments', desc: 'Fee records & balances', to: '/admin/payments', color: 'bg-emerald-50 text-emerald-600' },
  { icon: Award, label: 'Certificates', desc: 'View & issue course certificates', to: '/admin/certificates', color: 'bg-yellow-50 text-yellow-600' },
  { icon: BarChart2, label: 'Reports', desc: 'Platform analytics & exports', to: '/admin/reports', color: 'bg-rose-50 text-rose-600' },
  { icon: Bell, label: 'Notifications', desc: 'Send announcements', to: '/admin/notifications', color: 'bg-orange-50 text-orange-600' },
  { icon: MessageCircle, label: 'WhatsApp Hub', desc: 'ZoMo broadcasts, templates & delivery status', to: '/admin/whatsapp', color: 'bg-emerald-50 text-emerald-600' },
  { icon: Settings, label: 'Settings & Support', desc: 'Platform config & tickets', to: '/admin/settings', color: 'bg-slate-100 text-slate-600' },
];

export const AdminMore = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-lg text-[#101828] dark:text-white">More</h2>
        <p className="text-xs text-slate-500">All Super Admin tools and platform settings</p>
      </div>

      <div className="space-y-2">
        {MORE_ITEMS.map((item) => (
          <button
            key={item.to}
            onClick={() => navigate(item.to)}
            className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-800 p-4 flex items-center gap-4 text-left hover:border-[#583BFF]/30 hover:shadow-sm transition active:scale-[0.99]"
          >
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${item.color}`}>
              <item.icon className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display font-bold text-sm text-[#101828] dark:text-white">{item.label}</p>
              <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-gradient-to-r from-[#583BFF] to-indigo-600 p-5 text-white">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-80 mb-1">Super Admin</p>
        <p className="font-display font-bold text-lg">RUZANN Platform</p>
        <p className="text-xs opacity-70 mt-1">Full administrative access</p>
      </div>
    </div>
  );
};
