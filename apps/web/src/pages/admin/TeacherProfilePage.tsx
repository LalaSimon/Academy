import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { startOfDay } from 'date-fns';
import { Pencil } from 'lucide-react';
import { ClassStatus, Role } from '@academy/shared';
import { ClassList } from '@/components/classes/ClassList';
import { ClassPanel } from '@/components/classes/ClassPanel';
import { TeacherHours } from '@/components/teachers/TeacherHours';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';
import { EmptyState, RowList, Section } from '@/components/ui/section';
import { EraseUserButton } from '@/components/users/EraseUserButton';
import { UnconfirmedEmail } from '@/components/users/UnconfirmedEmail';
import { UserFormModal } from '@/components/users/UserFormModal';
import { useClasses } from '@/hooks/useClasses';
import { useGroups } from '@/hooks/useGroups';
import { useNow } from '@/hooks/useNow';
import { useUser } from '@/hooks/useUsers';
import { classEnd } from '@/lib/classes';
import { scheduleLabel } from '@/lib/groups';

const BACK = { to: '/admin/teachers', label: 'Nauczyciele' };
const TABS: PageTab[] = [
  { id: 'przeglad', label: 'Przegląd' },
  { id: 'godziny', label: 'Godziny' },
];

export function TeacherProfilePage() {
  const { teacherId = '' } = useParams<{ teacherId: string }>();
  const now = useNow();
  const tab = usePageTab(TABS);
  const [openClassId, setOpenClassId] = useState('');
  const [editing, setEditing] = useState(false);
  const { data: teacher, isLoading } = useUser(teacherId);
  const { data: groups } = useGroups({ teacherId, limit: 100 });
  const { data: classes } = useClasses({ teacherId, from: startOfDay(now).toISOString(), limit: 20 });

  if (isLoading) return <p className="py-16 text-center text-muted-foreground">Ładowanie…</p>;
  if (!teacher) return <PageHeader title="Nie znaleziono nauczyciela" back={BACK} />;

  const openClass = classes?.data.find((c) => c.id === openClassId);

  return (
    <div className="space-y-6">
      <PageHeader
        back={BACK}
        title={`${teacher.firstName} ${teacher.lastName}`}
        meta={
          <>
            <a href={`mailto:${teacher.email}`} className="text-foreground underline-offset-4 hover:underline">{teacher.email}</a>
            {teacher.phone && <a href={`tel:${teacher.phone}`} className="text-foreground underline-offset-4 hover:underline">{teacher.phone}</a>}
            {!teacher.isActive && <span className="font-medium text-warning">konto nieaktywne</span>}
            <UnconfirmedEmail user={teacher} />
          </>
        }
      >
        <EraseUserButton user={teacher} listPath={BACK.to} />
        <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> Edytuj</Button>
      </PageHeader>
      <PageTabs tabs={TABS} active={tab} label="Profil nauczyciela" />

      {tab === 'godziny' ? <TeacherHours teacherId={teacherId} /> : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Section title="Najbliższe zajęcia">
            <ClassList hideTeacher flat
              classes={(classes?.data ?? []).filter((c) => c.status !== ClassStatus.CANCELLED && classEnd(c) > now).slice(0, 8)}
              onOpen={setOpenClassId}
              empty="Brak zaplanowanych zajęć."
            />
          </Section>
          <Section title="Grupy">
            {groups?.data.length === 0 ? <EmptyState>Nie prowadzi żadnej grupy.</EmptyState> : (
              <RowList>
                {groups?.data.map((g) => (
                  <Link key={g.id} to={`/admin/groups/${g.id}`} className="block px-4 py-3 text-sm outline-none hover:bg-muted/50 focus-visible:bg-muted">
                    <span className="block truncate font-medium">{g.name}</span>
                    <span className="text-muted-foreground">{scheduleLabel(g.schedules) || 'Brak stałych terminów'}</span>
                  </Link>
                ))}
              </RowList>
            )}
          </Section>
        </div>
      )}

      {editing && <UserFormModal open onClose={() => setEditing(false)} editUser={teacher} fixedRole={Role.TEACHER} />}
      {openClass && <ClassPanel key={openClass.id} cls={openClass} onClose={() => setOpenClassId('')} />}
    </div>
  );
}
