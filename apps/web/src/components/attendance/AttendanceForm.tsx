import { useState } from 'react';
import { toast } from 'sonner';
import { ATTENDANCE_STATUS_LABEL, AttendanceStatus } from '@academy/shared';
import { Button } from '@/components/ui/button';
import { useBulkUpdateAttendance, useClassAttendance } from '@/hooks/useAttendance';
import { cn } from '@/lib/utils';

const OPTIONS: { status: AttendanceStatus; active: string }[] = [
  { status: AttendanceStatus.PRESENT, active: 'bg-success-subtle text-success' },
  { status: AttendanceStatus.LATE, active: 'bg-warning-subtle text-warning' },
  { status: AttendanceStatus.ABSENT, active: 'bg-destructive-subtle text-destructive' },
];

export function AttendanceForm({ classId }: { classId: string }) {
  const { data: records, isLoading, isError, refetch } = useClassAttendance(classId);
  const save = useBulkUpdateAttendance();
  const [changes, setChanges] = useState<Record<string, AttendanceStatus>>({});

  if (isLoading) {
    return (
      <div className="space-y-3" role="status" aria-label="Ładowanie listy obecności">
        {[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />)}
      </div>
    );
  }
  if (isError || !records) {
    return (
      <p className="text-sm text-destructive">
        Nie udało się wczytać listy.{' '}
        <button type="button" className="underline underline-offset-4" onClick={() => void refetch()}>Spróbuj ponownie</button>
      </p>
    );
  }
  if (records.length === 0) return <p className="text-sm text-muted-foreground">W tej grupie nie ma jeszcze uczniów.</p>;

  const statusOf = (r: (typeof records)[number]) => changes[r.student.id] ?? r.status;
  const unmarked = records.filter((r) => !statusOf(r));
  const newlyAbsent = records.filter((r) => changes[r.student.id] === AttendanceStatus.ABSENT && r.status !== AttendanceStatus.ABSENT);
  const items = Object.entries(changes).map(([studentId, status]) => ({ studentId, status }));

  const handleSave = () =>
    save.mutate(
      { classId, items },
      {
        onSuccess: () => {
          setChanges({});
          toast.success('Obecność zapisana');
        },
        onError: () => toast.error('Nie udało się zapisać obecności'),
      },
    );

  return (
    <div>
      {unmarked.length > 1 && (
        <Button
          variant="outline"
          size="sm"
          className="mb-3"
          onClick={() =>
            setChanges((prev) => ({
              ...prev,
              ...Object.fromEntries(unmarked.map((r) => [r.student.id, AttendanceStatus.PRESENT])),
            }))
          }
        >
          {unmarked.length === records.length ? 'Wszyscy obecni' : 'Pozostali obecni'}
        </Button>
      )}

      <ul className="divide-y divide-border border-y border-border">
        {records.map((r) => {
          const name = `${r.student.firstName ?? ''} ${r.student.lastName ?? ''}`.trim();
          const current = statusOf(r);
          return (
            <li key={r.student.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
              <span className="text-sm">
                {name}
                {current === AttendanceStatus.EXCUSED && <span className="block text-muted-foreground">{ATTENDANCE_STATUS_LABEL.EXCUSED}</span>}
              </span>
              <div role="group" aria-label={name} className="flex divide-x divide-border overflow-hidden rounded-md border border-input">
                {OPTIONS.map(({ status, active }) => (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={current === status}
                    onClick={() => setChanges((prev) => ({ ...prev, [r.student.id]: status }))}
                    className={cn(
                      'px-2.5 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:py-1.5',
                      current === status ? cn('font-medium', active) : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    {ATTENDANCE_STATUS_LABEL[status]}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      {newlyAbsent.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          Zapis wyśle powiadomienie o nieobecności:{' '}
          {newlyAbsent.map((r) => `${r.student.firstName} ${r.student.lastName}`).join(', ')}.
        </p>
      )}
      <Button className="mt-4" onClick={handleSave} disabled={items.length === 0 || save.isPending}>
        {save.isPending ? 'Zapisywanie…' : 'Zapisz obecność'}
      </Button>
    </div>
  );
}
