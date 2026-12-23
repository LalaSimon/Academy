import { BookOpen, Calendar, CalendarClock, Clock } from 'lucide-react';
import { AppShell, type NavItem } from './AppShell';

const ITEMS: NavItem[] = [
  { to: '/teacher/dashboard', label: 'Dziś', icon: CalendarClock },
  { to: '/teacher/classes', label: 'Zajęcia', icon: Calendar },
  { to: '/teacher/groups', label: 'Grupy', icon: BookOpen },
  { to: '/teacher/stats', label: 'Godziny', icon: Clock },
];

export function TeacherLayout() {
  return <AppShell sections={[{ items: ITEMS }]} mobileItems={ITEMS} />;
}
