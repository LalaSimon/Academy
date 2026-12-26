import { useState } from 'react';
import { Link } from 'react-router-dom';
import { courseLabel } from '@academy/shared';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { GroupFormModal } from '@/components/groups/GroupFormModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useDeleteGroup, useGroups, type Group } from '@/hooks/useGroups';
import { useRowLink } from '@/hooks/useRowLink';
import { fullName, languageColors } from '@/lib/classes';
import { scheduleLabel } from '@/lib/groups';

export function GroupsPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ group: Group | null } | null>(null);
  const phrase = useDebouncedValue(search.trim());
  const { data, isLoading, isError } = useGroups({ search: phrase || undefined, page, limit: 20 });
  const deleteGroup = useDeleteGroup();
  const rowLink = useRowLink();

  return (
    <div className="space-y-5">
      <PageHeader title="Grupy">
        <Button onClick={() => setForm({ group: null })}><Plus /> Dodaj grupę</Button>
      </PageHeader>
      <div className="flex items-center gap-5">
        <Input
          type="search"
          aria-label="Szukaj grupy"
          placeholder="Szukaj grupy…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-full sm:w-80"
        />
        <p className="ml-auto shrink-0 text-sm text-muted-foreground tabular-nums">Łącznie: {data?.total ?? '…'}</p>
      </div>
      {isError && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać grup.</p>}

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table className="table-fixed sm:min-w-[820px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {[['Grupa', 'sm:w-[32%]'], ['Terminy', 'w-32 sm:w-auto'], ['Nauczyciel', 'hidden w-[20%] sm:table-cell'], ['Uczniowie', 'hidden w-40 sm:table-cell']].map(([t, w]) => (
                <TableHead key={t} className={`px-4 text-muted-foreground ${w}`}>{t}</TableHead>
              ))}
              <TableHead className="hidden w-24 sm:table-cell"><span className="sr-only">Akcje</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(isLoading || data?.data.length === 0) && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                  {isLoading ? 'Ładowanie…' : phrase ? 'Żadna grupa nie pasuje do wyszukiwania.' : 'Brak grup. Dodaj pierwszą grupę.'}
                </TableCell>
              </TableRow>
            )}
            {data?.data.map((g) => {
              const free = g.maxStudents - g._count.students;
              return (
                <TableRow key={g.id} onClick={rowLink(`/admin/groups/${g.id}`)} className="cursor-pointer">
                  <TableCell className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <span className="h-9 w-1 shrink-0 rounded-full" style={{ backgroundColor: languageColors(g.language).color }} aria-hidden />
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          <Link to={`/admin/groups/${g.id}`} className="underline-offset-4 hover:underline">{g.name}</Link>
                          {!g.isActive && <span className="ml-2 font-normal text-muted-foreground">(nieaktywna)</span>}
                        </p>
                        <p className="truncate text-muted-foreground">{courseLabel(g)}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="truncate px-4 py-2.5">
                    {scheduleLabel(g.schedules) || <span className="text-muted-foreground">Brak stałych terminów</span>}
                  </TableCell>
                  <TableCell className="hidden truncate px-4 py-2.5 sm:table-cell">
                    <Link to={`/admin/teachers/${g.teacher.id}`} className="underline-offset-4 hover:underline">{fullName(g.teacher)}</Link>
                  </TableCell>
                  <TableCell className="hidden px-4 py-2.5 tabular-nums sm:table-cell">
                    {g._count.students} z {g.maxStudents}
                    <span className="ml-2 text-muted-foreground">{free > 0 ? `wolne: ${free}` : 'pełna'}</span>
                  </TableCell>
                  <TableCell className="hidden px-2 py-2.5 sm:table-cell">
                    <div className="flex justify-end">
                      <Button variant="ghost" size="icon-sm" aria-label={`Edytuj: ${g.name}`} onClick={() => setForm({ group: g })}><Pencil /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Usuń: ${g.name}`} onClick={() => confirm(`Usunąć grupę ${g.name}? Uczniowie stracą do niej przypisanie.`) && deleteGroup.mutate(g.id)}><Trash2 /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {data && <Pagination page={page} limit={data.limit} total={data.total} onChange={setPage} />}
      <GroupFormModal open={!!form} onClose={() => setForm(null)} editGroup={form?.group ?? null} />
    </div>
  );
}
