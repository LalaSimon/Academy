import { useLocation } from 'react-router-dom';
import { BookOpen, Calendar, ClipboardList, CreditCard, FolderOpen, LayoutDashboard } from 'lucide-react';
import { useParentProfile } from '@/hooks/useParentProfile';
import { AppShell, type NavItem } from './AppShell';

const DASHBOARD: NavItem = { to: '/parent/dashboard', label: 'Dashboard', icon: LayoutDashboard };

function childItems(childId: string): NavItem[] {
  const base = `/parent/children/${childId}`;
  return [
    { to: `${base}/classes`, label: 'Zajęcia', icon: Calendar },
    { to: `${base}/attendance`, label: 'Frekwencja', icon: ClipboardList },
    { to: `${base}/payments`, label: 'Płatności', icon: CreditCard },
    { to: `${base}/materials`, label: 'Materiały', icon: FolderOpen },
    { to: `${base}/groups`, label: 'Grupy', icon: BookOpen },
  ];
}

export function ParentLayout() {
  const { data: profile } = useParentProfile();
  const { pathname } = useLocation();
  const children = profile?.asParent?.map((p) => p.student) ?? [];
  const active = children.find((c) => pathname.includes(`/children/${c.id}/`)) ?? children[0];

  return (
    <AppShell
      sections={[
        { items: [DASHBOARD] },
        ...children.map((c) => ({ label: `${c.firstName} ${c.lastName}`, items: childItems(c.id) })),
      ]}
      mobileItems={active ? [DASHBOARD, ...childItems(active.id).slice(0, 3)] : [DASHBOARD]}
    />
  );
}
