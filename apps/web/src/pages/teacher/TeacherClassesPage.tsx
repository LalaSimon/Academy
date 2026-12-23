import { useState } from 'react';
import { startOfDay, subDays } from 'date-fns';
import { ClassStatus } from '@academy/shared';
import { ClassList } from '@/components/classes/ClassList';
import { ClassPanel } from '@/components/classes/ClassPanel';
import { PageHeader } from '@/components/ui/page-header';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';
import { useClasses } from '@/hooks/useClasses';
import { useNow } from '@/hooks/useNow';
import { classEnd, classState } from '@/lib/classes';

const PAST_DAYS = 90;

export function TeacherClassesPage() {
  const now = useNow();
  const [openId, setOpenId] = useState<string | null>(null);
  const today = startOfDay(now);
  // Osobne zapytania, żeby minione nie zjadały limitu 200 nadchodzącym
  const ahead = useClasses({ from: today.toISOString(), limit: 200 });
  const before = useClasses({ from: subDays(today, PAST_DAYS).toISOString(), to: new Date(today.getTime() - 1).toISOString(), limit: 200 });

  const fromToday = ahead.data?.data ?? [];
  const upcoming = fromToday.filter((c) => classEnd(c) > now && c.status !== ClassStatus.COMPLETED);
  const past = [...(before.data?.data ?? []), ...fromToday.filter((c) => !upcoming.includes(c))].reverse();
  const unmarked = past.filter((c) => classState(c, now) === 'unmarked');

  const tabs: PageTab[] = [
    { id: 'nadchodzace', label: 'Nadchodzące' },
    { id: 'obecnosc', label: 'Do uzupełnienia', hint: unmarked.length || undefined },
    { id: 'minione', label: 'Minione' },
  ];
  const tab = usePageTab(tabs);
  const [list, empty] =
    tab === 'minione'
      ? [past, 'Brak zajęć z ostatnich 90 dni.']
      : tab === 'obecnosc'
        ? [unmarked, 'Wszystkie obecności są uzupełnione.']
        : [upcoming, 'Brak nadchodzących zajęć.'];
  const open = [...upcoming, ...past].find((c) => c.id === openId);

  return (
    <div className="space-y-6">
      <PageHeader title="Zajęcia" />
      <PageTabs tabs={tabs} active={tab} label="Zajęcia" />
      {(ahead.isError || before.isError) && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać zajęć.</p>}
      {ahead.isLoading || before.isLoading ? <p className="text-sm text-muted-foreground">Ładowanie…</p> : (
        <ClassList hideTeacher classes={list} onOpen={setOpenId} empty={empty} />
      )}
      {open && <ClassPanel key={open.id} cls={open} manage={false} onClose={() => setOpenId(null)} />}
    </div>
  );
}
