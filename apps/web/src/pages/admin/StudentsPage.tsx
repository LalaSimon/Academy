import { Role } from '@academy/shared';
import { UsersTable } from '@/components/users/UsersTable';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';

const TABS: PageTab[] = [
  { id: 'uczniowie', label: 'Uczniowie' },
  { id: 'rodzice', label: 'Rodzice' },
];

export function StudentsPage() {
  const tab = usePageTab(TABS);
  return (
    <UsersTable
      key={tab}
      role={tab === 'rodzice' ? Role.PARENT : Role.STUDENT}
      title="Uczniowie i rodzice"
      tabs={<PageTabs tabs={TABS} active={tab} label="Rodzaj kont" />}
    />
  );
}
