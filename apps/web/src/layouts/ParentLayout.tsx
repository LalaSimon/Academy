import { House, UserRound } from 'lucide-react';
import { useParentProfile } from '@/hooks/useParentProfile';
import { AppShell, type NavItem } from './AppShell';

/** Jedna pozycja na dziecko; reszta jest w zakładkach na jego stronie. */
export function ParentLayout() {
  const { data: profile } = useParentProfile();
  const items: NavItem[] = [
    { to: '/parent/dashboard', label: 'Start', icon: House },
    ...(profile?.asParent.map(({ student: c }) => ({ to: `/parent/children/${c.id}`, label: c.firstName, icon: UserRound })) ?? []),
  ];
  return <AppShell sections={[{ items }]} mobileItems={items.slice(0, 4)} />;
}
