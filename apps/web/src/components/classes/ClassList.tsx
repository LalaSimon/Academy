import { isSameDay, isSameYear } from 'date-fns';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState, RowList } from '@/components/ui/section';
import type { Class } from '@/hooks/useClasses';
import { useNow } from '@/hooks/useNow';
import { classEnd, classStart, classState, classTeacher, formatTime, fullName, languageColors, studentCount, type ClassState } from '@/lib/classes';
import { cn, safeExternalUrl } from '@/lib/utils';

/** Link do spotkania pojawia się w wierszu pół godziny przed startem. */
const JOIN_BEFORE_MS = 30 * 60_000;

const STATE: Record<ClassState, { label: string; className: string } | null> = {
  upcoming: null,
  live: { label: 'Trwają', className: 'bg-success-subtle text-success' },
  unmarked: { label: 'Bez obecności', className: 'bg-warning-subtle text-warning' },
  cancelled: { label: 'Odwołane', className: 'bg-muted text-muted-foreground' },
  done: null,
};

function dayLabel(date: Date, now: Date) {
  const text = date.toLocaleDateString('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: isSameYear(date, now) ? undefined : 'numeric',
  });
  return `${isSameDay(date, now) ? 'Dziś, ' : ''}${isSameDay(date, now) ? text : text.charAt(0).toUpperCase() + text.slice(1)}`;
}

interface RowProps {
  cls: Class;
  now: Date;
  onOpen: (id: string) => void;
  showDate?: boolean;
  learner?: boolean;
  /** Gdy cała lista dotyczy jednego nauczyciela. */
  hideTeacher?: boolean;
}

function ClassRow({ cls, now, onOpen, showDate, learner, hideTeacher }: RowProps) {
  const state = classState(cls, now);
  // Brak zaznaczonej obecności to sprawa szkoły, nie ucznia
  const badge = learner && state === 'unmarked' ? null : STATE[state];
  const start = classStart(cls);
  const joinable = state !== 'cancelled' && start.getTime() - JOIN_BEFORE_MS <= now.getTime() && classEnd(cls) > now;
  const joinUrl = joinable && cls.meetLink ? safeExternalUrl(cls.meetLink) : undefined;
  const who = cls.group?.name ?? (cls.student ? `${fullName(cls.student)} (1:1)` : '');
  return (
    <div className="relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/50">
      <span className="w-1 self-stretch rounded-full" style={{ backgroundColor: languageColors(cls.group?.language).color }} aria-hidden />
      {showDate && (
        <span className="w-20 shrink-0 text-sm sm:w-24">
          <span className="block font-medium">{isSameDay(start, now) ? 'Dziś' : start.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })}</span>
          <span className="block text-muted-foreground">{start.toLocaleDateString('pl-PL', { weekday: 'long' })}</span>
        </span>
      )}
      <span className="w-12 shrink-0 text-sm font-medium tabular-nums">{formatTime(start)}</span>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onOpen(cls.id)}
          className={cn(
            'block max-w-full truncate text-left text-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring',
            state === 'cancelled' && 'text-muted-foreground line-through',
          )}
        >
          {cls.title}
        </button>
        <p className="truncate text-sm text-muted-foreground">
          {[who !== cls.title && who, `do ${formatTime(classEnd(cls))}`, !hideTeacher && fullName(classTeacher(cls)), !learner && !cls.meetLink && (state === 'upcoming' || state === 'live') && 'brak linku'].filter(Boolean).join(' · ')}
        </p>
      </div>
      {joinUrl && (
        <a href={joinUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ size: 'sm' }), 'relative z-10')}>Dołącz</a>
      )}
      {badge ? (
        <span className={cn('shrink-0 rounded-md px-2 py-0.5 text-xs font-medium', badge.className)}>{badge.label}</span>
      ) : (
        state === 'done' && !learner && <span className="shrink-0 text-xs text-muted-foreground">{cls._count.attendances}/{studentCount(cls)} zaznaczonych</span>
      )}
    </div>
  );
}

interface Props {
  classes: Class[];
  onOpen: (id: string) => void;
  empty: string;
  /** Jedna lista z datą w wierszu: dla grupy czy osoby, gdzie w dniu są jedne zajęcia. */
  flat?: boolean;
  learner?: boolean;
  /** Gdy cała lista dotyczy jednego nauczyciela. */
  hideTeacher?: boolean;
}

/** Zajęcia w kolejności, w jakiej przyszły: pogrupowane po dniach albo jedną listą. */
export function ClassList({ classes, onOpen, empty, flat, learner, hideTeacher }: Props) {
  const now = useNow();
  if (classes.length === 0) return <EmptyState>{empty}</EmptyState>;

  if (flat) {
    return (
      <RowList>
        {classes.map((cls) => <ClassRow key={cls.id} cls={cls} now={now} onOpen={onOpen} showDate learner={learner} hideTeacher={hideTeacher} />)}
      </RowList>
    );
  }

  const days: { key: string; date: Date; items: Class[] }[] = [];
  for (const cls of classes) {
    const date = classStart(cls);
    const key = date.toDateString();
    if (days.at(-1)?.key !== key) days.push({ key, date, items: [] });
    days.at(-1)!.items.push(cls);
  }

  return (
    <div className="space-y-5">
      {days.map((day) => (
        <section key={day.key}>
          <h3 className="mb-2 text-sm font-medium text-muted-foreground">{dayLabel(day.date, now)}</h3>
          <RowList>
            {day.items.map((cls) => <ClassRow key={cls.id} cls={cls} now={now} onOpen={onOpen} learner={learner} hideTeacher={hideTeacher} />)}
          </RowList>
        </section>
      ))}
    </div>
  );
}
