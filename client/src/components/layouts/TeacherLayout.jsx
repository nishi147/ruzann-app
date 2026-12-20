import {
  Home,
  Users,
  Video,
  FileText,
  ClipboardCheck,
  CheckSquare,
  FolderOpen,
  Megaphone,
  TrendingUp,
  Clock,
  User,
  CalendarDays,
} from 'lucide-react';
import { AppShell } from './AppShell';

const navItems = [
  { to: '/teacher/dashboard', label: 'Dashboard', shortLabel: 'Home', icon: Home },
  { to: '/teacher/batches', label: 'My Batches', shortLabel: 'Batches', icon: Users },
  { to: '/teacher/classes', label: 'Manage Classes', shortLabel: 'Classes', icon: Video },
  { to: '/teacher/calendar', label: 'Class Calendar', shortLabel: 'Calendar', icon: CalendarDays },
  { to: '/teacher/class-performance', label: 'Class Performance', shortLabel: 'Duration', icon: Clock },
  { to: '/teacher/assignments', label: 'Assignments', shortLabel: 'Tasks', icon: FileText },
  { to: '/teacher/submissions', label: 'Submissions', shortLabel: 'Review', icon: ClipboardCheck },
  { to: '/teacher/attendance', label: 'Attendance', shortLabel: 'Attend', icon: CheckSquare },
  { to: '/teacher/materials', label: 'Study Materials', shortLabel: 'Files', icon: FolderOpen },
  { to: '/teacher/announcements', label: 'Announcements', shortLabel: 'Alerts', icon: Megaphone },
  { to: '/teacher/performance', label: 'Students', shortLabel: 'Students', icon: TrendingUp },
  { to: '/teacher/profile', label: 'Profile', shortLabel: 'Profile', icon: User },
];

// Exact 5 mobile tabs: Home, Batches, Assignments, Students, Profile
const mobileItems = [navItems[0], navItems[1], navItems[3], navItems[8], navItems[9]];

export const TeacherLayout = () => (
  <AppShell
    navItems={navItems}
    mobileItems={mobileItems}
    roleLabel="Teacher Portal"
    homePath="/teacher/dashboard"
    profilePath="/teacher/profile"
  />
);
