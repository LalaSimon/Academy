import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addDays, isSameDay, startOfDay } from 'date-fns';
import { Video } from 'lucide-react';
import { ClassStatus, PaymentStatus } from '@academy/shared';
import { ClassList } from '@/components/classes/ClassList';
import { Button, buttonVariants } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { useStudentStats } from '@/hooks/useAttendance';
import { useClasses } from '@/hooks/useClasses';
import { useNow } from '@/hooks/useNow';
import { usePayments } from '@/hooks/usePayments';
import { classEnd, classStart, classTeacher, formatTime, fullName, languageColors } from '@/lib/classes';
import { formatMoney } from '@/lib/payments';
import { DEFAULT_PERIOD, periodRange } from '@/lib/period';
import { cn, safeExternalUrl } from '@/lib/utils';
import { LearnerClassSheet } from './LearnerClassSheet';

interface Props {
  studentId: string;
  /** Brak: uczeń niepełnoletni, za którego płaci rodzic. */
  paymentsPath?: string;
  attendancePath: string;
  classesPath: string;
}

function whenLabel(start: Date, now: Date) {
  if (isSameDay(start, now)) return 'Dziś';
  if (isSameDay(start, addDays(now, 1))) return 'Jutro';
  const day = start.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
  return day.charAt(0).toUpperCase() + day.slice(1);
}

/** Start ucznia i rodzica: najbliższe zajęcia na wierzchu, obok tylko to, co wymaga uwagi. */
export function LearnerOverview({ studentId, paymentsPath, attendancePath, classesPath }: Props) {
  const now = useNow();
  const [openId, setOpenId] = useState('');
  const { data: classes, isLoading } = useClasses({ studentId, from: startOfDay(now).toISOString(), limit: 20 });
  const { data: payments } = usePayments({ studentId, limit: 100, enabled: !!paymentsPath });
  const { data: stats } = useStudentStats(studentId, periodRange(DEFAULT_PERIOD));

  const ahead = (classes?.data ?? []).filter((c) => classEnd(c) > now);
  const next = ahead.find((c) => c.status !== ClassStatus.CANCELLED);
  const rest = ahead.filter((c) => c !== next).slice(0, 5);
  const open = ahead.find((c) => c.id === openId);
  const due = (payments?.data ?? []).filter((p) => p.status === PaymentStatus.PENDING || p.status === PaymentStatus.OVERDUE);
  const overdue = due.some((p) => p.status === PaymentStatus.OVERDUE);
  const meetUrl = next?.meetLink ? safeExternalUrl(next.meetLink) : undefined;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-8">
        {isLoading && <p className="text-sm text-muted-foreground">Ładowanie…</p>}
        {classes && !next && <p className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">Brak zaplanowanych zajęć.</p>}
        {next && (
          <section aria-label="Najbliższe zajęcia" className="rounded-lg p-5 sm:p-6" style={languageColors(next.group?.language)}>
            <p className="font-medium">
              {classStart(next) <= now ? 'Trwają teraz' : whenLabel(classStart(next), now)}, {formatTime(classStart(next))}–{formatTime(classEnd(next))}
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{next.title}</h2>
            <p className="mt-1 text-sm">prowadzi {fullName(classTeacher(next))}</p>
            {!meetUrl && <p className="mt-3 text-sm">Szkoła nie dodała jeszcze linku do spotkania.</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              {meetUrl && <a href={meetUrl} target="_blank" rel="noreferrer" className={buttonVariants()}><Video /> Dołącz do zajęć</a>}
              <Button variant="outline" className="text-foreground" onClick={() => setOpenId(next.id)}>Szczegóły i materiały</Button>
            </div>
          </section>
        )}
        {rest.length > 0 && (
          <Section title="Kolejne zajęcia" action={<Link to={classesPath} className="text-sm text-primary hover:underline">Wszystkie</Link>}>
            <ClassList flat learner classes={rest} onOpen={setOpenId} empty="" />
          </Section>
        )}
      </div>

      {/* Na telefonie zaległość nie może czekać pod listą zajęć */}
      <div className={cn('space-y-3', overdue && 'order-first lg:order-none')}>
        {paymentsPath && payments && (
          <Link to={paymentsPath} className="block rounded-lg border border-border bg-card px-4 py-3 outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring">
            <span className="block text-sm text-muted-foreground">Do zapłaty</span>
            <span className="block text-xl font-semibold tabular-nums">{formatMoney(due.reduce((sum, p) => sum + Number(p.amount), 0))}</span>
            {overdue && <span className="block text-sm font-medium text-destructive">Minął termin płatności</span>}
          </Link>
        )}
        {stats && stats.overall.total > 0 && (
          <Link to={attendancePath} className="block rounded-lg border border-border bg-card px-4 py-3 outline-none hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring">
            <span className="block text-sm text-muted-foreground">Obecność w tym roku szkolnym</span>
            <span className="block text-xl font-semibold tabular-nums">{stats.overall.attendanceRate}%</span>
          </Link>
        )}
      </div>
      {open && <LearnerClassSheet cls={open} onClose={() => setOpenId('')} />}
    </div>
  );
}
