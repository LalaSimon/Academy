import { Link } from 'react-router-dom';
import { courseLabel } from '@academy/shared';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, RowList } from '@/components/ui/section';
import { useGroups } from '@/hooks/useGroups';
import { languageColors } from '@/lib/classes';
import { scheduleLabel } from '@/lib/groups';

export function TeacherGroupsPage() {
  // Backend sam zawęża listę do grup zalogowanego nauczyciela
  const { data, isLoading, isError } = useGroups({ limit: 100 });
  return (
    <div className="space-y-6">
      <PageHeader title="Grupy" />
      {isLoading && <p className="text-sm text-muted-foreground">Ładowanie…</p>}
      {isError && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać grup.</p>}
      {data?.data.length === 0 && <EmptyState>Nie prowadzisz jeszcze żadnej grupy.</EmptyState>}
      {!!data?.data.length && (
        <RowList>
          {data.data.map((g) => (
            <Link key={g.id} to={`/teacher/groups/${g.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm outline-none hover:bg-muted/50 focus-visible:bg-muted">
              <span className="h-9 w-1 rounded-full" style={{ backgroundColor: languageColors(g.language).color }} aria-hidden />
              <span className="min-w-0 flex-1 basis-40">
                <span className="block truncate font-medium">{g.name}</span>
                <span className="text-muted-foreground">{courseLabel(g)}</span>
              </span>
              <span className="w-44">{scheduleLabel(g.schedules) || 'Brak stałych terminów'}</span>
              <span className="w-28 text-muted-foreground">{g._count.students} z {g.maxStudents} uczniów</span>
            </Link>
          ))}
        </RowList>
      )}
    </div>
  );
}
