import { useState } from 'react';
import { PeriodPicker } from '@/components/ui/period-picker';
import { EmptyState, RowList, Section } from '@/components/ui/section';
import { useTeacherStats } from '@/hooks/useUsers';
import { DEFAULT_PERIOD, periodRange } from '@/lib/period';

const hours = (h: number) => `${h.toLocaleString('pl-PL', { maximumFractionDigits: 1 })} h`;

/** Godziny do rozliczenia: suma, miesiące, grupy. Liczą się tylko zajęcia zakończone. */
export function TeacherHours({ teacherId }: { teacherId: string }) {
  const [period, setPeriod] = useState(DEFAULT_PERIOD);
  const { data, isLoading, isError } = useTeacherStats(teacherId, periodRange(period));
  const open = data ? data.overall.total - data.overall.completed - data.overall.cancelled : 0;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p>
          <span className="text-3xl font-semibold tabular-nums">{data ? hours(data.overall.hours) : '…'}</span>{' '}
          <span className="text-muted-foreground">{data && `zakończone zajęcia: ${data.overall.completed}`}</span>
        </p>
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>
      {open > 0 && (
        <p className="rounded-md bg-warning-subtle px-3 py-2 text-sm text-warning">
          Zajęcia bez statusu „zakończone”: {open}. Nie wliczają się jeszcze do godzin.
        </p>
      )}
      {isLoading && <p className="text-sm text-muted-foreground">Ładowanie…</p>}
      {isError && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać godzin.</p>}
      {data?.overall.total === 0 && <EmptyState>Brak zajęć w tym okresie.</EmptyState>}
      {data && data.overall.total > 0 && (
        <div className="grid gap-7 lg:grid-cols-2">
          <Section title="Miesiące">
            <RowList>
              {data.byMonth.map((m) => (
                <div key={`${m.year}-${m.month}`} className="flex justify-between gap-4 px-4 py-3 text-sm">
                  <span>{new Date(m.year, m.month - 1, 1).toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}</span>
                  <span className="text-muted-foreground"><b className="font-semibold text-foreground">{hours(m.hours)}</b> · {m.completed} z {m.total} zajęć</span>
                </div>
              ))}
            </RowList>
          </Section>
          <Section title="Grupy">
            <RowList>
              {data.byGroup.map((g) => (
                <div key={g.group.id} className="flex justify-between gap-4 px-4 py-3 text-sm">
                  <span className="truncate">{g.group.name}</span>
                  <span className="shrink-0 text-muted-foreground"><b className="font-semibold text-foreground">{hours(g.hours)}</b> · {g.completed} z {g.total} zajęć</span>
                </div>
              ))}
            </RowList>
          </Section>
        </div>
      )}
    </div>
  );
}
