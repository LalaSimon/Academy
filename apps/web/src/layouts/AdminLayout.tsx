import {
  BookOpen,
  Calendar,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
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
    { to: '/admin/students', label: 'Uczniowie', icon: GraduationCap },
    { to: '/admin/groups', label: 'Grupy', icon: BookOpen },
    { to: '/admin/classes', label: 'Zajęcia', icon: Calendar },
    { to: '/admin/payments', label: 'Płatności', icon: CreditCard },
    { to: '/admin/attendance', label: 'Frekwencja', icon: ClipboardList },
    { to: '/admin/materials', label: 'Materiały', icon: FolderOpen },
    { to: '/admin/teachers', label: 'Nauczyciele', icon: Users },
    { to: '/admin/reports', label: 'Raporty', icon: FileSpreadsheet },
  ];

  return <AppShell sections={[{ items }]} mobileItems={[items[0], items[1], items[3], items[4]]} />;
}
