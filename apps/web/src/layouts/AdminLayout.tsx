import {
  BookOpen,
  Calendar,
  CalendarClock,
  CreditCard,
  FolderOpen,
  GraduationCap,
  Users,
} from 'lucide-react';
import { useAttention } from '@/hooks/useAttention';
import { AppShell, type NavItem } from './AppShell';

export function AdminLayout() {
  const { count } = useAttention();

  const items: NavItem[] = [
    { to: '/admin', label: 'Dziś', icon: CalendarClock, count, end: true },
    { to: '/admin/classes', label: 'Kalendarz', icon: Calendar },
    { to: '/admin/students', label: 'Uczniowie', icon: GraduationCap },
    { to: '/admin/groups', label: 'Grupy', icon: BookOpen },
    { to: '/admin/payments', label: 'Płatności', icon: CreditCard },
  ];
  // Rzeczy ustawiane raz na jakiś czas nie konkurują z codzienną pracą
  const setup: NavItem[] = [
    { to: '/admin/teachers', label: 'Nauczyciele', icon: Users },
    { to: '/admin/materials', label: 'Materiały', icon: FolderOpen },
  ];

  return <AppShell sections={[{ items }, { label: 'Szkoła', items: setup }]} mobileItems={[items[0], items[1], items[2], items[4]]} />;
}
