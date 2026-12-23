import { Calendar, CreditCard, FolderOpen, House } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { AppShell, type NavItem } from './AppShell';

const ITEMS: NavItem[] = [
  { to: '/student/dashboard', label: 'Start', icon: House },
  { to: '/student/classes', label: 'Zajęcia', icon: Calendar },
  { to: '/student/materials', label: 'Materiały', icon: FolderOpen },
];
const PAYMENTS: NavItem = { to: '/student/payments', label: 'Płatności', icon: CreditCard };

export function StudentLayout() {
  // Za niepełnoletnich płaci rodzic
  const isMinor = useAuthStore((s) => s.user?.isMinor);
  const items = isMinor ? ITEMS : [...ITEMS, PAYMENTS];
  return <AppShell sections={[{ items }]} mobileItems={items} />;
}
