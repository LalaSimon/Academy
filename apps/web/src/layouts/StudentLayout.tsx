import { BookOpen, Calendar, ClipboardList, CreditCard, FolderOpen, LayoutDashboard } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { AppShell, type NavItem } from './AppShell';

const ITEMS: NavItem[] = [
  { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/student/classes', label: 'Moje zajęcia', icon: Calendar },
  { to: '/student/materials', label: 'Materiały', icon: FolderOpen },
  { to: '/student/attendance', label: 'Frekwencja', icon: ClipboardList },
  { to: '/student/groups', label: 'Moje grupy', icon: BookOpen },
];
const PAYMENTS: NavItem = { to: '/student/payments', label: 'Płatności', icon: CreditCard };

export function StudentLayout() {
  // Za niepełnoletnich płaci rodzic
  const isMinor = useAuthStore((s) => s.user?.isMinor);
  const items = isMinor ? ITEMS : [...ITEMS, PAYMENTS];

  return (
    <AppShell
      sections={[{ items }]}
      mobileItems={[...ITEMS.slice(0, 3), isMinor ? ITEMS[3] : PAYMENTS]}
    />
  );
}
