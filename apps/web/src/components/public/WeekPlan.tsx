import { languageColors } from '@/lib/classes';
import { cn } from '@/lib/utils';

const FROM = 15;
const TO = 20;
const HOURS = Array.from({ length: TO - FROM }, (_, i) => FROM + i);

// Made-up week: shows how the plan looks, not what the school offers
const DAYS: { name: string; classes: { start: number; length: number; language: string; level: string; hello: string }[] }[] = [
  { name: 'pon', classes: [
    { start: 16, length: 1, language: 'Angielski', level: 'A2', hello: 'Hello!' },
    { start: 18, length: 1.5, language: 'Niemiecki', level: 'B1', hello: 'Guten Tag!' },
  ] },
  { name: 'wt', classes: [{ start: 17, length: 1.5, language: 'Hiszpański', level: 'A1', hello: '¡Hola!' }] },
  { name: 'śr', classes: [
    { start: 16, length: 1, language: 'Angielski', level: 'A2', hello: 'Hi again!' },
    { start: 18.5, length: 1.5, language: 'Angielski', level: 'B2', hello: 'Let’s talk' },
  ] },
  { name: 'czw', classes: [{ start: 17.5, length: 1.5, language: 'Niemiecki', level: 'B1', hello: 'Wie geht’s?' }] },
  { name: 'pt', classes: [{ start: 15.5, length: 1.5, language: 'Hiszpański', level: 'A1', hello: '¿Qué tal?' }] },
];
const NOW = { day: 'śr', time: 17.4 };

const top = (hour: number) => `${((hour - FROM) / (TO - FROM)) * 100}%`;
const clock = (hour: number) => `${Math.floor(hour)}:${hour % 1 ? '30' : '00'}`;

/** Sample week in the colours of the app's calendar. */
export function WeekPlan({ className }: { className?: string }) {
  return (
    <figure className={cn('overflow-hidden rounded-lg bg-card text-card-foreground', className)}>
      <figcaption className="px-4 py-3 text-sm font-medium">Przykładowy tydzień</figcaption>
      <div aria-hidden className="flex border-t border-border text-xs">
        <div className="w-12 shrink-0 pt-8">
          <div className="relative h-90">
            {HOURS.map((h) => <span key={h} className="absolute right-2 text-muted-foreground tabular-nums" style={{ top: top(h) }}>{h}:00</span>)}
          </div>
        </div>
        <div className="grid flex-1 grid-cols-3 sm:grid-cols-5">
          {DAYS.map((day, i) => (
            <div key={day.name} className={cn('border-l border-border', i > 2 && 'hidden sm:block')}>
              <div className={cn('h-8 px-2 pt-2 font-medium', day.name === NOW.day ? 'text-foreground' : 'text-muted-foreground')}>{day.name}</div>
              <div className="relative h-90">
                {HOURS.map((h) => <div key={h} className="absolute inset-x-0 border-t border-border" style={{ top: top(h) }} />)}
                {day.classes.map((c) => (
                  <div
                    key={c.start}
                    className="absolute inset-x-1 overflow-hidden rounded-md px-2 py-1.5 leading-snug"
                    style={{ ...languageColors(c.language), top: top(c.start), height: `calc(${(c.length / (TO - FROM)) * 100}% - 3px)` }}
                  >
                    <p className="truncate text-sm font-semibold">{c.hello}</p>
                    <p className="truncate">{c.language} {c.level}</p>
                    {c.length > 1 && <p className="tabular-nums">{clock(c.start)}</p>}
                  </div>
                ))}
                {day.name === NOW.day && <div className="absolute inset-x-0 border-t-2 border-now" style={{ top: top(NOW.time) }} />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}
