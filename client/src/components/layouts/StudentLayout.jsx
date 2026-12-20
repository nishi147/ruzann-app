import {
  Home,
  Video,
  FileText,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Bell,
  User,
  Award,
  LifeBuoy,
  FolderOpen,
} from 'lucide-react';
import { AppShell } from './AppShell';

const navItems = [
  { to: '/student/dashboard', label: 'Home', shortLabel: 'Home', icon: Home },
  { to: '/student/classes', label: 'My Classes', shortLabel: 'Classes', icon: Video },
  { to: '/student/assignments', label: 'Assignments', shortLabel: 'Assignments', icon: FileText },
  { to: '/student/courses', label: 'My Courses', shortLabel: 'Courses', icon: BookOpen },
  { to: '/student/materials', label: 'Study Materials', shortLabel: 'Notes', icon: FolderOpen },
  { to: '/student/timetable', label: 'Class Calendar', shortLabel: 'Schedule', icon: CalendarDays },
  { to: '/student/attendance', label: 'Attendance', shortLabel: 'Attend', icon: CheckSquare },
  { to: '/student/notifications', label: 'Notifications', shortLabel: 'Alerts', icon: Bell },
  { to: '/student/certificates', label: 'Certificates', shortLabel: 'Certs', icon: Award },
  { to: '/student/profile', label: 'My Profile', shortLabel: 'Profile', icon: User },
  { to: '/student/support', label: 'Help & Support', shortLabel: 'Help', icon: LifeBuoy },
];

// Exact 5 mobile tabs: Home, Classes, Assignments, Notifications, Profile
const mobileItems = [navItems[0], navItems[1], navItems[2], navItems[6], navItems[8]];

export const StudentLayout = () => (
  <AppShell
    navItems={navItems}
    mobileItems={mobileItems}
    roleLabel="Student Portal"
    homePath="/student/dashboard"
    profilePath="/student/profile"
  />
);
