import { useState } from 'react';
import { startOfDay, subDays } from 'date-fns';
import { ClassList } from '@/components/classes/ClassList';
import { ClassPanel } from '@/components/classes/ClassPanel';
import { PageHeader } from '@/components/ui/page-header';
import { Section } from '@/components/ui/section';
import { useClasses } from '@/hooks/useClasses';
import { useNow } from '@/hooks/useNow';
import { classStart, classState } from '@/lib/classes';
import { useAuthStore } from '@/store/auth.store';

const LOOKBACK_DAYS = 14;

/** Dzień nauczyciela: dzisiejsze zajęcia, zaległa obecność i co dalej. */
export function TeacherDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const now = useNow();
  const [openId, setOpenId] = useState<string | null>(null);
  const today = startOfDay(now);
  // Backend sam zawęża wynik do zajęć zalogowanego nauczyciela
  const { data, isLoading, isError } = useClasses({ from: subDays(today, LOOKBACK_DAYS).toISOString(), limit: 200 });

  const classes = data?.data ?? [];
  const isToday = (d: Date) => d.toDateString() === now.toDateString();
  const todays = classes.filter((c) => isToday(classStart(c)));
  const unmarked = classes.filter((c) => classState(c, now) === 'unmarked').reverse();
  const later = classes.filter((c) => classStart(c) > now && !isToday(classStart(c))).slice(0, 6);
  const open = classes.find((c) => c.id === openId);

  return (
    <div className="space-y-6">
      <PageHeader title={`Cześć, ${user?.firstName ?? ''}`} meta={<span>{now.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}</span>} />
      {isError && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać zajęć.</p>}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Section title="Dzisiejsze zajęcia">
          {isLoading ? <p className="text-sm text-muted-foreground">Ładowanie…</p> : (
            <ClassList hideTeacher flat classes={todays} onOpen={setOpenId} empty="Dziś nie prowadzisz zajęć." />
          )}
        </Section>
        <div className="space-y-8">
          {unmarked.length > 0 && (
            <Section title={`Uzupełnij obecność (${unmarked.length})`}>
              <ClassList hideTeacher flat classes={unmarked} onOpen={setOpenId} empty="" />
            </Section>
          )}
          <Section title="Kolejne dni">
            <ClassList hideTeacher flat classes={later} onOpen={setOpenId} empty="Brak zaplanowanych zajęć." />
          </Section>
        </div>
      </div>
      {open && <ClassPanel key={open.id} cls={open} manage={false} onClose={() => setOpenId(null)} />}
    </div>
  );
}
