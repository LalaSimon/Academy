import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PeriodPicker } from '@/components/ui/period-picker';
import { EmptyState, RowList, Section } from '@/components/ui/section';
import { useStudentStats, type AttendanceStatus } from '@/hooks/useAttendance';
import { DEFAULT_PERIOD, periodRange } from '@/lib/period';
import { cn } from '@/lib/utils';

const STATUS: Record<AttendanceStatus, { label: string; className: string }> = {
  PRESENT: { label: 'Obecność', className: 'text-success' },
  LATE: { label: 'Spóźnienie', className: 'text-warning' },
  ABSENT: { label: 'Nieobecność', className: 'text-destructive' },
  EXCUSED: { label: 'Usprawiedliwiona', className: 'text-muted-foreground' },
};

interface Props {
  studentId: string;
  /** Tylko admin: przejście do grupy i do panelu zajęć. */
  groupPath?: (id: string) => string;
  onOpenClass?: (id: string) => void;
}

/** Obecność ucznia: jeden wynik, podział na grupy, historia. */
export function StudentAttendance({ studentId, groupPath, onOpenClass }: Props) {
  const [period, setPeriod] = useState(DEFAULT_PERIOD);
  const [showAll, setShowAll] = useState(false);
  const { data: stats, isLoading, isError } = useStudentStats(studentId, periodRange(period));

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {stats && stats.overall.total > 0 ? (
          <p>
            <span className="text-3xl font-semibold tabular-nums">{stats.overall.attendanceRate}%</span>{' '}
            <span className="text-muted-foreground">
              obecności: {stats.overall.present + stats.overall.late} z {stats.overall.total} zajęć
              {stats.overall.late > 0 && `, w tym spóźnienia: ${stats.overall.late}`}
            </span>
          </p>
        ) : <span />}
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Ładowanie…</p>}
      {isError && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać obecności.</p>}
      {stats?.overall.total === 0 && <EmptyState>W tym okresie nikt nie zaznaczył jeszcze obecności.</EmptyState>}

      {stats && stats.byGroup.length > 1 && (
        <Section title="Według grup">
          <RowList>
            {stats.byGroup.map((g) => (
              <div key={g.group.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                {groupPath ? <Link to={groupPath(g.group.id)} className="truncate font-medium hover:underline">{g.group.name}</Link> : <span className="truncate font-medium">{g.group.name}</span>}
                <span className="shrink-0 text-muted-foreground"><b className="font-semibold text-foreground">{g.attendanceRate}%</b> z {g.total} zajęć</span>
              </div>
            ))}
          </RowList>
        </Section>
      )}

      {stats && stats.history.length > 0 && (
        <Section title="Historia">
          <RowList>
            {stats.history.slice(0, showAll ? undefined : 15).map((h) => (
              <div key={h.class.id} className={cn('relative flex items-center gap-4 px-4 py-3 text-sm', onOpenClass && 'hover:bg-muted/50')}>
                <span className="w-24 shrink-0 text-muted-foreground tabular-nums">{new Date(h.class.scheduledAt).toLocaleDateString('pl-PL')}</span>
                <span className="min-w-0 flex-1 truncate">
                  {onOpenClass ? (
                    <button type="button" onClick={() => onOpenClass(h.class.id)} className="font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">{h.class.title}</button>
                  ) : <span className="font-medium">{h.class.title}</span>}
                </span>
                <span className={cn('shrink-0 font-medium', STATUS[h.status].className)}>{STATUS[h.status].label}</span>
              </div>
            ))}
          </RowList>
          {!showAll && stats.history.length > 15 && (
            <button type="button" onClick={() => setShowAll(true)} className="mt-3 text-sm text-primary hover:underline">Pokaż wszystkie ({stats.history.length})</button>
          )}
        </Section>
      )}
    </div>
  );
}
