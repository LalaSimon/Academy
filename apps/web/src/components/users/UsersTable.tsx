import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Trash2, UserPlus } from 'lucide-react';
import { ERASE_BLOCKER_LABEL, Role, type EraseBlocker } from '@academy/shared';
import { toast } from 'sonner';
import { ExportButton } from '@/components/reports/ExportButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useRowLink } from '@/hooks/useRowLink';
import { useDeleteUser, useUsers, type User } from '@/hooks/useUsers';
import { formatMoney } from '@/lib/payments';
import { UserFormModal } from './UserFormModal';

export type PeopleRole = Exclude<Role, 'ADMIN'>;

const none = <span className="text-muted-foreground">–</span>;
const linkClass = 'underline-offset-4 hover:underline';

function StudentLinks({ people }: { people: { id: string; firstName: string; lastName: string }[] }) {
  return people.length === 0 ? none : people.map((p, i) => (
    <span key={p.id}>{i > 0 && ', '}<Link to={`/admin/students/${p.id}`} className={linkClass}>{p.firstName} {p.lastName}</Link></span>
  ));
}

// Kolumny mówią to, po co się na daną listę wchodzi; rola i „aktywny” były wszędzie takie same
const COLUMNS: Record<PeopleRole, { title: string; className?: string; cell: (u: User) => ReactNode }[]> = {
  STUDENT: [
    {
      title: 'Grupy',
      className: 'hidden sm:table-cell',
      cell: (u) => (u.studentGroups?.length ? u.studentGroups.map(({ group: g }, i) => (
        <span key={g.id}>{i > 0 && ', '}<Link to={`/admin/groups/${g.id}`} className={linkClass}>{g.name}</Link></span>
      )) : none),
    },
    {
      title: 'Opiekun',
      className: 'hidden w-[20%] sm:table-cell',
      cell: (u) => {
        const { parent, consentAt } = u.asStudent?.[0] ?? {};
        if (parent) return <>{parent.firstName} {parent.lastName}{u.isMinor && !consentAt && <span className="block text-sm text-warning">Brak zgody</span>}</>;
        return u.isMinor ? <span className="font-medium text-warning">Brak opiekuna</span> : none;
      },
    },
    {
      title: 'Zaległości',
      className: 'w-28 text-right sm:w-32',
      cell: (u) => {
        const due = (u.payments ?? []).reduce((sum, p) => sum + Number(p.amount), 0);
        return due > 0 ? <span className="font-medium text-destructive tabular-nums">{formatMoney(due)}</span> : none;
      },
    },
  ],
  PARENT: [
    { title: 'Dzieci', cell: (u) => <StudentLinks people={(u.asParent ?? []).map((a) => a.student)} /> },
    { title: 'Telefon', className: 'hidden w-44 sm:table-cell', cell: (u) => u.phone ?? none },
  ],
  TEACHER: [{ title: 'Telefon', className: 'hidden sm:table-cell', cell: (u) => u.phone ?? none }],
};

const TEXT: Record<PeopleRole, { add: string; empty: string }> = {
  STUDENT: { add: 'Dodaj ucznia', empty: 'Brak uczniów.' },
  PARENT: { add: 'Dodaj rodzica', empty: 'Brak rodziców.' },
  TEACHER: { add: 'Dodaj nauczyciela', empty: 'Brak nauczycieli.' },
};

function profilePath(user: User) {
  if (user.role === Role.STUDENT) return `/admin/students/${user.id}`;
  if (user.role === Role.TEACHER) return `/admin/teachers/${user.id}`;
  return null;
}

export function UsersTable({ role, title, tabs }: { role: PeopleRole; title: string; tabs?: ReactNode }) {
  const [search, setSearch] = useState('');
  const [minorOnly, setMinorOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ user: User | null } | null>(null);
  const phrase = useDebouncedValue(search.trim());
  const rowLink = useRowLink();
  const columns = COLUMNS[role];
  const query = { role, search: phrase || undefined, isMinor: minorOnly || undefined };
  const { data, isLoading, isError } = useUsers({ ...query, page, limit: 20 });
  const deleteUser = useDeleteUser();

  const erase = (user: User) => {
    const name = `${user.firstName} ${user.lastName}`;
    if (!confirm(`Usunąć dane osoby: ${name}? Tego nie da się cofnąć.\n\nKonto i dane osobowe znikną. Płatności, obecność i odbyte zajęcia zostaną bez nazwiska. Jeśli potrzebujesz ich z nazwiskiem, np. do księgowości, najpierw zrób eksport.`)) return;
    deleteUser.mutate(user.id, {
      onSuccess: () => toast.success('Dane usunięte'),
      onError: (e) => {
        const blockers = (e as { response?: { data?: { blockers?: EraseBlocker[] } } }).response?.data?.blockers;
        toast.error(`Nie można jeszcze usunąć: ${name}`, {
          description: blockers?.map((b) => ERASE_BLOCKER_LABEL[b]).join(' ') ?? 'Spróbuj ponownie.',
          duration: 10_000,
        });
      },
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader title={title}>
        <ExportButton type="students" params={{ role, search: query.search, isMinor: minorOnly ? 'true' : undefined }} />
        <Button onClick={() => setForm({ user: null })}><UserPlus /> {TEXT[role].add}</Button>
      </PageHeader>
      {tabs}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Input
          type="search"
          aria-label="Szukaj osoby"
          placeholder="Szukaj po imieniu, nazwisku, e-mailu…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-full sm:w-80"
        />
        {role === Role.STUDENT && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={minorOnly} onChange={(e) => { setMinorOnly(e.target.checked); setPage(1); }} />
            Tylko niepełnoletni
          </label>
        )}
        <p className="ml-auto text-sm text-muted-foreground tabular-nums">Łącznie: {data?.total ?? '…'}</p>
      </div>

      {isError && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać listy.</p>}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table className="table-fixed sm:min-w-[760px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-4 sm:w-[34%] text-muted-foreground">Imię i nazwisko</TableHead>
              {columns.map((c) => <TableHead key={c.title} className={`px-4 text-muted-foreground ${c.className ?? ''}`}>{c.title}</TableHead>)}
              <TableHead className={role === Role.PARENT ? 'w-24' : 'hidden w-24 sm:table-cell'}><span className="sr-only">Akcje</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(isLoading || data?.data.length === 0) && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length + 2} className="py-12 text-center text-muted-foreground">
                  {isLoading ? 'Ładowanie…' : phrase ? 'Nikt nie pasuje do wyszukiwania.' : TEXT[role].empty}
                </TableCell>
              </TableRow>
            )}
            {data?.data.map((user) => {
              const profile = profilePath(user);
              const name = `${user.firstName} ${user.lastName}`;
              return (
                <TableRow key={user.id} onClick={profile ? rowLink(profile) : undefined} className={profile ? 'cursor-pointer' : undefined}>
                  <TableCell className="px-4 py-2.5">
                    <p className="truncate font-medium">
                      {profile ? <Link to={profile} className={linkClass}>{name}</Link> : name}
                      {!user.isActive && <span className="ml-2 font-normal text-muted-foreground">(nieaktywne konto)</span>}
                    </p>
                    <p className="truncate text-muted-foreground">{user.email}</p>
                  </TableCell>
                  {columns.map((c) => <TableCell key={c.title} className={`truncate px-4 py-2.5 ${c.className ?? ''}`}>{c.cell(user)}</TableCell>)}
                  <TableCell className={role === Role.PARENT ? 'px-2 py-2.5' : 'hidden px-2 py-2.5 sm:table-cell'}>
                    <div className="flex justify-end">
                      <Button variant="ghost" size="icon-sm" aria-label={`Edytuj: ${name}`} onClick={() => setForm({ user })}><Pencil /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Usuń: ${name}`} onClick={() => erase(user)}><Trash2 /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {data && <Pagination page={page} limit={data.limit} total={data.total} onChange={setPage} />}

      <UserFormModal open={!!form} onClose={() => setForm(null)} editUser={form?.user} fixedRole={role} />
    </div>
  );
}
