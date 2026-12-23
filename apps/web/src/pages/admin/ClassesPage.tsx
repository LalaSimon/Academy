import { useMemo, useState } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { addDays, addMonths, addWeeks, endOfDay, endOfMonth, endOfWeek, format, getDay, parse, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import { pl } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Role } from '@academy/shared';
import { ClassFormModal } from '@/components/classes/ClassFormModal';
import { ClassList } from '@/components/classes/ClassList';
import { ClassPanel } from '@/components/classes/ClassPanel';
import { ExportButton } from '@/components/reports/ExportButton';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAttention } from '@/hooks/useAttention';
import { useClasses, type Class } from '@/hooks/useClasses';
import { useUsers } from '@/hooks/useUsers';
import { classEnd, classStart, classState, classTeacher, fullName, languageColors } from '@/lib/classes';

const WEEK = { weekStartsOn: 1 } as const;
const LIST_DAYS = 14;

const localizer = dateFnsLocalizer({ format, parse, startOfWeek: (d: Date) => startOfWeek(d, WEEK), getDay, locales: { pl } });

const weekday = (d: Date) => d.toLocaleDateString('pl-PL', { weekday: 'short' });
const shortDay = (d: Date) => d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });

/** Zakres dat widoku: tyle pobieramy i tyle pokazuje nagłówek. */
function viewRange(view: string, date: Date) {
  if (view === 'miesiac') return { from: startOfWeek(startOfMonth(date), WEEK), to: endOfWeek(endOfMonth(date), WEEK) };
  if (view === 'lista') return { from: startOfDay(date), to: endOfDay(addDays(date, LIST_DAYS - 1)) };
  return { from: startOfWeek(date, WEEK), to: endOfWeek(date, WEEK) };
}

export function ClassesPage() {
  const { unmarked, now } = useAttention();
  const tabs: PageTab[] = [
    { id: 'tydzien', label: 'Tydzień' },
    { id: 'miesiac', label: 'Miesiąc' },
    { id: 'lista', label: 'Lista' },
    { id: 'obecnosc', label: 'Do uzupełnienia', hint: unmarked.length || undefined },
  ];
  // Siatka tygodnia nie mieści się na telefonie, więc tam startujemy od listy
  const [narrow] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const ordered = narrow ? [tabs[2], tabs[3]] : tabs;
  const view = usePageTab(ordered);

  const [date, setDate] = useState(() => new Date());
  const [teacherId, setTeacherId] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ at?: string } | null>(null);

  const range = viewRange(view, date);
  // shortcut: 200 zajęć na widok (limit API); przy większej szkole komunikat niżej odsyła do filtra
  const { data, isLoading, isError, refetch } = useClasses({
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    teacherId: teacherId || undefined,
    limit: 200,
  });
  const { data: teachers } = useUsers({ role: Role.TEACHER, limit: 100 });

  const classes = useMemo(() => data?.data ?? [], [data]);
  const toMark = teacherId ? unmarked.filter((c) => classTeacher(c)?.id === teacherId) : unmarked;
  const selected = [...classes, ...unmarked].find((c) => c.id === selectedId);
  const events = useMemo(
    () => classes.map((c) => ({ title: c.title, start: classStart(c), end: classEnd(c), resource: c })),
    [classes],
  );

  const move = (n: number) =>
    setDate((d) => (view === 'miesiac' ? addMonths(d, n) : view === 'lista' ? addDays(d, n * LIST_DAYS) : addWeeks(d, n)));
  const rangeLabel =
    view === 'miesiac'
      ? date.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })
      : `${shortDay(range.from)} – ${shortDay(range.to)} ${range.to.getFullYear()}`;

  return (
    <div className="space-y-5">
      <PageHeader title="Kalendarz">
        <ExportButton type="attendance" label="Eksport frekwencji" />
        <Button onClick={() => setCreating({})}><Plus /> Dodaj zajęcia</Button>
      </PageHeader>

      <PageTabs tabs={ordered} active={view} label="Widok kalendarza" />

      <div className="flex flex-wrap items-center gap-2">
        {view !== 'obecnosc' && (
          <>
            <Button variant="outline" size="icon" aria-label="Wcześniej" onClick={() => move(-1)}><ChevronLeft /></Button>
            <Button variant="outline" size="icon" aria-label="Później" onClick={() => move(1)}><ChevronRight /></Button>
            <Button variant="outline" onClick={() => setDate(new Date())}>Dziś</Button>
            <p className="px-2 font-medium" aria-live="polite">{rangeLabel}</p>
          </>
        )}
        {view === 'obecnosc' && <p className="text-sm text-muted-foreground">Zajęcia z ostatnich 14 dni, na których nikt nie zaznaczył obecności.</p>}
        <Select value={teacherId} onValueChange={(v: string | null) => setTeacherId(v ?? '')}>
          <SelectTrigger className="ml-auto w-52" aria-label="Nauczyciel">
            <SelectValue>{(v: string) => (v ? fullName(teachers?.data.find((t) => t.id === v) ?? null) : 'Wszyscy nauczyciele')}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Wszyscy nauczyciele</SelectItem>
            {teachers?.data.map((t) => <SelectItem key={t.id} value={t.id}>{fullName(t)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isError && (
        <p role="alert" className="text-sm text-destructive">
          Nie udało się pobrać zajęć. <button type="button" className="underline" onClick={() => void refetch()}>Spróbuj ponownie</button>
        </p>
      )}
      {view !== 'obecnosc' && data && data.total > data.data.length && (
        <p className="text-sm text-warning">Pokazuję {data.data.length} z {data.total} zajęć. Wybierz nauczyciela albo krótszy okres.</p>
      )}

      {view === 'obecnosc' ? (
        <ClassList classes={toMark} onOpen={setSelectedId} empty="Wszystkie obecności są uzupełnione." />
      ) : view === 'lista' ? (
        isLoading ? <p className="py-10 text-center text-sm text-muted-foreground">Ładowanie…</p> : (
          <ClassList classes={classes} onOpen={setSelectedId} empty="Brak zajęć w tym okresie." />
        )
      ) : (
        <div className="school-calendar h-[calc(100dvh-15rem)] min-h-[520px] rounded-lg border border-border bg-card p-3">
          <Calendar
            localizer={localizer}
            culture="pl"
            toolbar={false}
            events={events}
            date={date}
            view={view === 'miesiac' ? 'month' : 'week'}
            onNavigate={setDate}
            onView={() => undefined}
            drilldownView={null}
            selectable
            popup
            onSelectEvent={(e) => setSelectedId((e.resource as Class).id)}
            onSelectSlot={({ start }) => {
              const at = new Date(start);
              if (view === 'miesiac') at.setHours(9);
              setCreating({ at: format(at, "yyyy-MM-dd'T'HH:mm") });
            }}
            tooltipAccessor={(e) => `${e.title}, ${fullName(classTeacher(e.resource as Class))}`}
            min={new Date(2000, 0, 1, 7)}
            max={new Date(2000, 0, 1, 22)}
            formats={{
              dayFormat: (d: Date) => `${weekday(d)} ${d.getDate()}`,
              weekdayFormat: (d: Date) => weekday(d),
              eventTimeRangeFormat: ({ start }: { start: Date }) => format(start, 'HH:mm'),
            }}
            messages={{ showMore: (n) => `+${n} więcej` }}
            eventPropGetter={(e) => {
              const cls = e.resource as Class;
              const state = classState(cls, now);
              return {
                className: state === 'cancelled' ? 'line-through opacity-60' : undefined,
                style: {
                  ...languageColors(cls.group?.language),
                  border: state === 'unmarked' ? '2px dashed var(--warning)' : 'none',
                },
              };
            }}
          />
        </div>
      )}

      {creating && <ClassFormModal open onClose={() => setCreating(null)} defaultScheduledAt={creating.at} />}
      {selected && <ClassPanel key={selected.id} cls={selected} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
