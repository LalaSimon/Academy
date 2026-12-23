import type { Class } from '@/hooks/useClasses';
import {
  classStart, classState, classTeacher, formatTime, fullName, languageColors, studentCount, type ClassState,
} from '@/lib/classes';
import { cn } from '@/lib/utils';

const MIN_HOURS = 6;
const LANE_HEIGHT = 80;

interface Props {
  classes: Class[];
  now: Date;
  onSelect: (cls: Class) => void;
}

const STATE_TAG: Partial<Record<ClassState, { label: string; className: string }>> = {
  unmarked: { label: 'uzupełnij', className: 'bg-destructive-subtle text-destructive' },
  live: { label: 'trwa', className: 'bg-success-subtle text-success' },
  done: { label: 'gotowe', className: 'bg-muted text-muted-foreground' },
  cancelled: { label: 'odwołane', className: 'bg-muted text-muted-foreground' },
};

function stateLabel(cls: Class, state: ClassState) {
  return state === 'upcoming' ? `${studentCount(cls)} os.` : STATE_TAG[state]!.label;
}

/** Godziny liczone od północy dnia zajęć, więc 23:30 + 60 min to 24,5. */
function hourOf(cls: Class) {
  const start = classStart(cls);
  const from = start.getHours() + start.getMinutes() / 60;
  return { from, to: from + cls.durationMin / 60 };
}

/** Wiersz na nauczyciela; nakładające się zajęcia trafiają na kolejny tor. */
function toRows(classes: Class[]) {
  const rows = new Map<string, { id: string; name: string; laneEnds: number[]; items: { cls: Class; lane: number }[] }>();
  for (const cls of classes) {
    const teacher = classTeacher(cls);
    const key = teacher?.id ?? '';
    const row = rows.get(key) ?? { id: key, name: fullName(teacher), laneEnds: [], items: [] };
    rows.set(key, row);
    const { from, to } = hourOf(cls);
    const free = row.laneEnds.findIndex((end) => end <= from);
    const lane = free === -1 ? row.laneEnds.length : free;
    row.laneEnds[lane] = to;
    row.items.push({ cls, lane });
  }
  return [...rows.values()];
}

export function DayTimeline({ classes, now, onSelect }: Props) {
  const spans = classes.map(hourOf);
  const last = Math.min(24, Math.ceil(Math.max(...spans.map((s) => s.to))));
  const first = Math.max(0, Math.min(Math.floor(Math.min(...spans.map((s) => s.from))), last - MIN_HOURS));
  const hours = last - first;
  const pct = (h: number) => ((h - first) / hours) * 100;
  const nowHour = now.getHours() + now.getMinutes() / 60;
  const showNow = nowHour >= first && nowHour <= last;

  return (
    <section aria-label="Plan dnia" className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="hidden overflow-x-auto md:block">
        <div style={{ minWidth: 160 + hours * 112 }}>
          <div className="grid grid-cols-[160px_1fr] border-b border-border text-sm text-muted-foreground">
            <div />
            <div className="relative h-8" aria-hidden>
              {Array.from({ length: hours - 1 }, (_, i) => first + i + 1)
                // Znacznik bieżącej godziny zasłoniłby sąsiednią
                .filter((h) => !showNow || Math.abs(h - nowHour) > 0.45)
                .map((h) => (
                <span key={h} className="absolute top-1.5 -translate-x-1/2" style={{ left: `${pct(h)}%` }}>{h}:00</span>
              ))}
              {showNow && (
                <span className="absolute top-1.5 z-10 -translate-x-1/2 rounded-sm bg-now px-1.5 text-xs leading-5 font-semibold text-white dark:text-black" style={{ left: `${pct(nowHour)}%` }}>
                  {formatTime(now)}
                </span>
              )}
            </div>
          </div>

          {toRows(classes).map((row) => (
            <div key={row.id} className="grid grid-cols-[160px_1fr] border-border not-last:border-b">
              <p className="self-center px-4 text-sm font-medium">{row.name}</p>
              <div
                className="relative"
                style={{
                  height: row.laneEnds.length * LANE_HEIGHT + 8,
                  backgroundImage: 'linear-gradient(90deg, var(--border) 1px, transparent 1px)',
                  backgroundSize: `${100 / hours}% 100%`,
                }}
              >
                {showNow && <div aria-hidden className="absolute inset-y-0 w-0.5 bg-now" style={{ left: `${pct(nowHour)}%` }} />}
                {row.items.map(({ cls, lane }) => {
                  const { from, to } = hourOf(cls);
                  const state = classState(cls, now);
                  const time = formatTime(classStart(cls));
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      title={cls.title}
                      onClick={() => onSelect(cls)}
                      className={cn(
                        'absolute overflow-hidden rounded-md px-2 text-left leading-tight outline-none transition-[filter] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 dark:hover:brightness-125',
                        state === 'unmarked' && 'ring-2 ring-inset ring-now',
                      )}
                      style={{
                        left: `calc(${pct(from)}% + 3px)`,
                        width: `calc(${((Math.min(to, 24) - from) / hours) * 100}% - 5px)`,
                        top: lane * LANE_HEIGHT + 8,
                        height: LANE_HEIGHT - 8,
                        ...languageColors(state === 'cancelled' ? null : cls.group?.language),
                      }}
                    >
                      <span className={cn('line-clamp-2 text-sm leading-tight font-semibold', state === 'cancelled' && 'line-through')}>{cls.title}</span>
                      <span className="mt-0.5 block truncate text-[0.8125rem]">
                        {state === 'unmarked' ? <span className="sr-only">{time}, </span> : `${time}, `}
                        {stateLabel(cls, state)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {classes.map((cls) => {
          const state = classState(cls, now);
          const tag = STATE_TAG[state];
          return (
            <li key={cls.id}>
              <button
                type="button"
                onClick={() => onSelect(cls)}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="w-11 font-semibold">{formatTime(classStart(cls))}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate', state === 'cancelled' && 'line-through')}>{cls.title}</span>
                  <span className="block truncate text-sm text-muted-foreground">{fullName(classTeacher(cls))}</span>
                </span>
                {tag && <span className={cn('rounded-sm px-2 py-0.5 text-sm font-medium', tag.className)}>{tag.label}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
