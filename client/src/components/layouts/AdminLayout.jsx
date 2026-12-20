import {
  Home,
  GraduationCap,
  Users,
  BookOpen,
  Layers,
  Grid3X3,
  Video,
  FileText,
  CreditCard,
  Award,
  BarChart3,
  Bell,
  Settings,
  MoreHorizontal,
  Activity,
  ShieldAlert,
  MessageCircle,
  CalendarDays,
  FolderOpen,
} from 'lucide-react';
import { AppShell } from './AppShell';

const navItems = [
  { to: '/admin/dashboard', label: 'Overview', shortLabel: 'Home', icon: Home },
  { to: '/admin/students', label: 'Students', shortLabel: 'Students', icon: GraduationCap },
  { to: '/admin/teachers', label: 'Teachers', shortLabel: 'Teachers', icon: Users },
  { to: '/admin/courses', label: 'Courses', shortLabel: 'Courses', icon: BookOpen },
  { to: '/admin/programs', label: 'Programs', shortLabel: 'Programs', icon: Layers },
  { to: '/admin/batches', label: 'Batches', shortLabel: 'Batches', icon: Grid3X3 },
  { to: '/admin/classes', label: 'Classes', shortLabel: 'Classes', icon: Video },
  { to: '/admin/calendar', label: 'Class Calendar', shortLabel: 'Calendar', icon: CalendarDays },
  { to: '/admin/materials', label: 'Study Materials', shortLabel: 'Files', icon: FolderOpen },
  { to: '/admin/monitoring', label: 'Class Monitoring', shortLabel: 'Monitor', icon: Activity },
  { to: '/admin/penalties', label: 'Penalties', shortLabel: 'Penalties', icon: ShieldAlert },
  { to: '/admin/assignments', label: 'Assignments', shortLabel: 'Tasks', icon: FileText },
  { to: '/admin/payments', label: 'Payments', shortLabel: 'Fees', icon: CreditCard },
  { to: '/admin/certificates', label: 'Certificates', shortLabel: 'Certs', icon: Award },
  { to: '/admin/reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  { to: '/admin/notifications', label: 'Notifications', shortLabel: 'Alerts', icon: Bell },
  { to: '/admin/whatsapp', label: 'WhatsApp Hub', shortLabel: 'WhatsApp', icon: MessageCircle },
  { to: '/admin/settings', label: 'Settings', shortLabel: 'Config', icon: Settings },
];

const moreItem = { to: '/admin/more', label: 'More', shortLabel: 'More', icon: MoreHorizontal };

// Exact 5 mobile tabs: Home, Students, Teachers, Courses, More
const mobileItems = [navItems[0], navItems[1], navItems[2], navItems[3], moreItem];

export const AdminLayout = () => (
  <AppShell
    navItems={navItems}
    mobileItems={mobileItems}
    roleLabel="Super Admin"
    homePath="/admin/dashboard"
    profilePath="/admin/settings"
  />
);
