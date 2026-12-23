import { BarChart2, BookOpen, Calendar, LayoutDashboard } from 'lucide-react';
import { AppShell, type NavItem } from './AppShell';

const ITEMS: NavItem[] = [
  { to: '/teacher/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/teacher/classes', label: 'Moje zajęcia', icon: Calendar },
  { to: '/teacher/groups', label: 'Moje grupy', icon: BookOpen },
  { to: '/teacher/stats', label: 'Rozliczenie godzin', icon: BarChart2 },
];

export function TeacherLayout() {
  return <AppShell sections={[{ items: ITEMS }]} mobileItems={ITEMS.slice(0, 3)} />;
}
