import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { addDays, differenceInCalendarDays, endOfMonth, format, startOfDay, startOfMonth } from 'date-fns';
import { pl } from 'date-fns/locale';
import { toast } from 'sonner';
import { ClassStatus, PaymentStatus, Role } from '@academy/shared';
import { ClassFormModal } from '@/components/classes/ClassFormModal';
import { ClassPanel } from '@/components/classes/ClassPanel';
import { DayTimeline } from '@/components/classes/DayTimeline';
import { Button } from '@/components/ui/button';
import { useRecentGroupAttendance } from '@/hooks/useAttendance';
import { useAttention } from '@/hooks/useAttention';
import { useClasses, type Class } from '@/hooks/useClasses';
import { usePaymentStats, useUpdatePaymentStatus, type Payment } from '@/hooks/usePayments';
import { classStart, formatTime } from '@/lib/classes';
import type { User } from '@/hooks/useUsers';
import { cn } from '@/lib/utils';

const LOW_ATTENDANCE = 70;
const VISIBLE_TASKS = 8;

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const money = (value: number, currency = 'PLN') =>
  value.toLocaleString('pl-PL', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2 });

function daysLate(payment: Payment, now: Date) {
  const days = differenceInCalendarDays(now, new Date(payment.dueDate));
  return days === 1 ? '1 dzień po terminie' : `${days} dni po terminie`;
}

function Skeleton({ className }: { className: string }) {
  return <div role="status" aria-label="Ładowanie" className={cn('animate-pulse rounded-lg bg-muted', className)} />;
}

function EmptyDay({ now }: { now: Date }) {
  const { data } = useClasses({ from: startOfDay(addDays(now, 1)).toISOString(), limit: 20 });
  const next = data?.data.find((c) => c.status !== ClassStatus.CANCELLED);
  return (
    <section aria-label="Plan dnia" className="rounded-lg border border-border bg-card px-5 py-6">
      <p className="font-medium">Dziś nie ma zajęć.</p>
      {next && (
        <p className="mt-1 text-sm text-muted-foreground">
          Najbliższe: {next.title}, {format(classStart(next), 'EEEE d MMMM', { locale: pl })} o {formatTime(classStart(next))}.
        </p>
      )}
    </section>
  );
}

function Task({ title, detail, amount, children }: { title: ReactNode; detail: string; amount?: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border py-3">
      <div className="min-w-0 flex-1 basis-48">
        <p>{title}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      {amount && <span className="font-semibold">{amount}</span>}
      {children}
    </li>
  );
}

function TaskList({ children }: { children: ReactNode[] }) {
  const [showAll, setShowAll] = useState(false);
  return (
    <>
      <ul className="border-t border-border">{showAll ? children : children.slice(0, VISIBLE_TASKS)}</ul>
      {!showAll && children.length > VISIBLE_TASKS && (
        <Button variant="ghost" className="mt-2" onClick={() => setShowAll(true)}>Pokaż wszystkie ({children.length})</Button>
      )}
    </>
  );
}

function WaitingTask({ person }: { person: User }) {
  const isParent = person.role === Role.PARENT;
  const parent = person.asStudent?.[0]?.parent;
  // A child's address is only a login, nobody reads mail there
  const contact = person.isMinor ? parent : person;
  const since = `Konto od ${format(new Date(person.createdAt), 'd MMMM', { locale: pl })}`;
  const guardian = parent ? `rodzic: ${parent.firstName} ${parent.lastName}` : 'brak opiekuna';
  const note = isParent ? 'rodzic, nie ma jeszcze dodanego dziecka' : person.isMinor && guardian;
  const linkClass = 'underline-offset-4 hover:underline';

  return (
    <Task
      title={<Link to={`/admin/students/${isParent ? 'parents/' : ''}${person.id}`} className={linkClass}>{person.firstName} {person.lastName}</Link>}
      detail={note ? `${since}, ${note}` : since}
    >
      {contact && (
        <div className="min-w-0 text-sm sm:text-right">
          {contact.phone && <a href={`tel:${contact.phone}`} className={cn('block font-medium', linkClass)}>{contact.phone}</a>}
          <a href={`mailto:${contact.email}`} className={cn('block truncate', linkClass)}>{contact.email}</a>
        </div>
      )}
    </Task>
  );
}

function OverdueTask({ payment, now }: { payment: Payment; now: Date }) {
  const [confirming, setConfirming] = useState(false);
  const updateStatus = useUpdatePaymentStatus();
  const name = `${payment.student.firstName} ${payment.student.lastName}`;

  // mutateAsync: wiersz znika po zapisie, a callbacki `mutate` giną z komponentem
  const markPaid = async () => {
    try {
      await updateStatus.mutateAsync({ id: payment.id, status: PaymentStatus.PAID });
      toast.success(`Wpłata zapisana: ${name}`);
    } catch {
      toast.error('Nie udało się zapisać wpłaty');
    }
  };

  return (
    <Task
      title={<Link to={`/admin/students/${payment.studentId}`} className="underline-offset-4 hover:underline">{name}</Link>}
      detail={confirming ? 'Potwierdzenie wpłaty zostanie wysłane e-mailem.' : `${payment.description}, ${daysLate(payment, now)}`}
      amount={money(Number(payment.amount), payment.currency)}
    >
      {confirming ? (
        <div className="flex gap-2">
          <Button onClick={() => void markPaid()} disabled={updateStatus.isPending}>Potwierdź</Button>
          <Button variant="ghost" onClick={() => setConfirming(false)}>Anuluj</Button>
        </div>
      ) : (
        <Button variant="outline" aria-label={`Oznacz wpłatę: ${name}`} onClick={() => setConfirming(true)}>Oznacz wpłatę</Button>
      )}
    </Task>
  );
}

function MonthPayments({ now }: { now: Date }) {
  const { data: stats, isError } = usePaymentStats({
    from: startOfMonth(now).toISOString(),
    to: endOfMonth(now).toISOString(),
  });
  if (isError) return <p className="text-sm text-destructive">Nie udało się wczytać płatności.</p>;
  if (!stats) return <Skeleton className="h-28" />;

  const parts = [
    { label: 'Opłacone', count: stats.paid, amount: stats.paidAmount, color: 'var(--chart-1)' },
    { label: 'Czekają', count: stats.pending, amount: stats.pendingAmount, color: 'var(--chart-2)' },
    { label: 'Zaległe', count: stats.overdue, amount: stats.overdueAmount, color: 'var(--chart-3)' },
  ];
  if (parts.every((p) => p.count === 0)) {
    return <p className="text-sm text-muted-foreground">Żadna płatność nie ma terminu w tym miesiącu.</p>;
  }

  return (
    <>
      <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-sm" aria-hidden>
        {parts.filter((p) => p.amount > 0).map((p) => <div key={p.label} style={{ flex: p.amount, background: p.color }} />)}
      </div>
      <table className="mt-3 w-full">
        <tbody>
          {parts.map((p) => (
            <tr key={p.label}>
              <th scope="row" className="py-1 text-left font-normal">
                <span aria-hidden className="mr-2 inline-block size-2.5 rounded-xs" style={{ background: p.color }} />
                {p.label}
              </th>
              <td className="py-1 text-right text-muted-foreground">{p.count}</td>
              <td className="w-28 py-1 text-right font-semibold">{money(p.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function RecentAttendance() {
  const { data: groups, isError } = useRecentGroupAttendance();
  if (isError) return <p className="text-sm text-destructive">Nie udało się wczytać frekwencji.</p>;
  if (!groups) return <Skeleton className="h-40" />;
  if (groups.length === 0) return <p className="text-sm text-muted-foreground">Pojawi się po pierwszych zajęciach grupy.</p>;

  return (
    <table className="w-full table-fixed">
      <tbody>
        {groups.map((g) => (
          <tr key={g.id}>
            <th scope="row" className="w-2/5 truncate py-0.5 pr-3 text-left text-sm font-normal">
              <Link to={`/admin/groups/${g.id}`} title={g.name} className="underline-offset-4 hover:underline">{g.name}</Link>
            </th>
            {Array.from({ length: 6 - g.classes.length }, (_, i) => <td key={i} />)}
            {g.classes.map((c) => {
              const cancelled = c.status === ClassStatus.CANCELLED;
              const low = c.attendanceRate !== null && c.attendanceRate < LOW_ATTENDANCE;
              return (
                <td key={c.id} className="p-0.5 text-center text-sm">
                  <div
                    className={cn(
                      'rounded-sm py-1 leading-tight',
                      cancelled || c.attendanceRate === null ? 'text-muted-foreground' : 'bg-muted',
                      low && !cancelled && 'bg-warning-subtle font-semibold text-warning',
                    )}
                  >
                    {cancelled ? 'odw.' : (c.attendanceRate ?? '–')}
                    <span className="block text-xs font-normal text-muted-foreground">{format(new Date(c.scheduledAt), 'd.MM')}</span>
                  </div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TodayPage() {
  const { now, classes, todayClasses, unmarked, overdue, waiting, isLoadingToday, isLoading, isError, refetch } = useAttention();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const selected = classes.find((c) => c.id === selectedId);
  const open = (cls: Class) => setSelectedId(cls.id);

  const tasks = [
    ...unmarked.map((cls) => (
      <Task
        key={cls.id}
        title="Zaznacz obecność"
        detail={`${cls.title}, ${format(classStart(cls), 'd MMMM', { locale: pl })}, ${formatTime(classStart(cls))}`}
      >
        <Button aria-label={`Zaznacz obecność: ${cls.title}`} onClick={() => open(cls)}>Zaznacz</Button>
      </Task>
    )),
    ...overdue.map((p) => <OverdueTask key={p.id} payment={p} now={now} />),
  ];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{capitalize(format(now, 'EEEE, d MMMM', { locale: pl }))}</h1>
        <Button onClick={() => setCreating(true)}>Dodaj zajęcia</Button>
      </div>

      {isError && (
        <div role="alert" className="mb-5 flex flex-wrap items-center gap-3 rounded-md bg-destructive-subtle px-4 py-3 text-sm text-destructive">
          Nie udało się wczytać wszystkich danych, więc lista może być niepełna.
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Spróbuj ponownie</Button>
        </div>
      )}

      {isLoadingToday ? (
        <Skeleton className="h-44" />
      ) : todayClasses.length > 0 ? (
        <DayTimeline classes={todayClasses} now={now} onSelect={open} />
      ) : (
        !isError && <EmptyDay now={now} />
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="space-y-9">
          <section aria-labelledby="attention">
            <h2 id="attention" className="mb-3 font-semibold">Wymaga reakcji</h2>
            {isLoading ? (
              <Skeleton className="h-40" />
            ) : tasks.length === 0 ? (
              !isError && <p className="text-sm text-muted-foreground">Obecności zaznaczone, brak zaległych płatności.</p>
            ) : (
              <TaskList>{tasks}</TaskList>
            )}
          </section>
          {waiting.length > 0 && (
            <section aria-labelledby="waiting">
              <h2 id="waiting" className="font-semibold">Czekają na ustalenie grupy</h2>
              <p className="mb-3 text-sm text-muted-foreground">Znikną stąd po zapisaniu do grupy albo dodaniu zajęć 1:1.</p>
              <TaskList>{waiting.map((p) => <WaitingTask key={p.id} person={p} />)}</TaskList>
            </section>
          )}
        </div>

        <div className="space-y-9">
          <section aria-labelledby="month-payments">
            <h2 id="month-payments" className="mb-3 font-semibold">Wpłaty za {format(now, 'LLLL', { locale: pl })}</h2>
            <MonthPayments now={now} />
          </section>
          <section aria-labelledby="recent-attendance">
            <h2 id="recent-attendance" className="mb-3 font-semibold">Frekwencja na ostatnich zajęciach, %</h2>
            <RecentAttendance />
          </section>
        </div>
      </div>

      {selected && <ClassPanel key={selected.id} cls={selected} onClose={() => setSelectedId(null)} />}
      <ClassFormModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
