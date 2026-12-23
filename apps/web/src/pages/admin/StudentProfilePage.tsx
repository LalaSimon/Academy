import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { StudentAttendance } from '@/components/attendance/StudentAttendance';
import { ClassList } from '@/components/classes/ClassList';
import { ClassPanel } from '@/components/classes/ClassPanel';
import { PaymentFormModal } from '@/components/payments/PaymentFormModal';
import { PaymentsTable } from '@/components/payments/PaymentsTable';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';
import { EmptyState, RowList, Section } from '@/components/ui/section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { UserFormModal } from '@/components/users/UserFormModal';
import { useClass, useClasses } from '@/hooks/useClasses';
import { useNow } from '@/hooks/useNow';
import { usePayments, usePaymentStats } from '@/hooks/usePayments';
import { useLinkParentStudent, useUnlinkParentStudent, useUser, useUsers, type UserDetail } from '@/hooks/useUsers';
import { classEnd } from '@/lib/classes';
import { formatMoney } from '@/lib/payments';
import { startOfDay } from 'date-fns';

const BACK = { to: '/admin/students', label: 'Uczniowie' };
const linkClass = 'text-foreground underline-offset-4 hover:underline';

function Guardian({ student }: { student: UserDetail }) {
  const [parentId, setParentId] = useState('');
  const parent = student.asStudent[0]?.parent;
  const { data: parents } = useUsers({ role: 'PARENT', limit: 100 });
  const link = useLinkParentStudent();
  const unlink = useUnlinkParentStudent();
  const onError = () => toast.error('Nie udało się zmienić opiekuna');

  if (parent) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
        <span className="font-medium">{parent.firstName} {parent.lastName}</span>
        <Button
          variant="ghost"
          size="sm"
          disabled={unlink.isPending}
          onClick={() => confirm('Odłączyć opiekuna? Straci dostęp do danych ucznia.') && unlink.mutate({ parentId: parent.id, studentId: student.id }, { onError })}
        >
          Odłącz
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3 text-sm">
      <p className={student.isMinor ? 'text-warning' : 'text-muted-foreground'}>
        {student.isMinor ? 'Uczeń jest niepełnoletni i nie ma przypisanego opiekuna.' : 'Uczeń pełnoletni, opiekun nie jest potrzebny.'}
      </p>
      <div className="flex gap-2">
        <Select value={parentId} onValueChange={(v: string | null) => setParentId(v ?? '')}>
          <SelectTrigger className="min-w-0 flex-1" aria-label="Rodzic">
            <SelectValue>{(v: string) => {
              const p = parents?.data.find((x) => x.id === v);
              return p ? `${p.firstName} ${p.lastName}` : 'Wybierz rodzica';
            }}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {parents?.data.map((p) => <SelectItem key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.email})</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" disabled={!parentId || link.isPending} onClick={() => link.mutate({ parentId, studentId: student.id }, { onError })}>Przypisz</Button>
      </div>
    </div>
  );
}

export function StudentProfilePage() {
  const { studentId = '' } = useParams<{ studentId: string }>();
  const now = useNow();
  const [openClassId, setOpenClassId] = useState('');
  const [editing, setEditing] = useState(false);
  const [charging, setCharging] = useState(false);

  const { data: student, isLoading } = useUser(studentId);
  const { data: openClass } = useClass(openClassId);
  const { data: upcoming } = useClasses({ studentId, from: startOfDay(now).toISOString(), limit: 20 });
  const { data: payments } = usePayments({ studentId, limit: 100 });
  const { data: money } = usePaymentStats({ studentId });

  const tabs: PageTab[] = [
    { id: 'przeglad', label: 'Przegląd' },
    { id: 'obecnosc', label: 'Obecność' },
    { id: 'platnosci', label: 'Płatności', hint: money?.overdue || undefined },
  ];
  const tab = usePageTab(tabs);

  if (isLoading) return <p className="py-16 text-center text-muted-foreground">Ładowanie…</p>;
  if (!student) return <PageHeader title="Nie znaleziono ucznia" back={BACK} />;

  const next = (upcoming?.data ?? []).filter((c) => c.status !== 'CANCELLED' && classEnd(c) > now).slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        back={BACK}
        title={`${student.firstName} ${student.lastName}`}
        meta={
          <>
            <a href={`mailto:${student.email}`} className={linkClass}>{student.email}</a>
            {student.phone && <a href={`tel:${student.phone}`} className={linkClass}>{student.phone}</a>}
            {student.isMinor && <span>niepełnoletni</span>}
            {!student.isActive && <span className="font-medium text-warning">konto nieaktywne</span>}
          </>
        }
      >
        <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> Edytuj</Button>
        <Button onClick={() => setCharging(true)}><Plus /> Nowa płatność</Button>
      </PageHeader>
      <PageTabs tabs={tabs} active={tab} label="Profil ucznia" />

      {tab === 'przeglad' && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Section title="Najbliższe zajęcia">
            <ClassList flat classes={next} onOpen={setOpenClassId} empty="Brak zaplanowanych zajęć." />
          </Section>
          <div className="space-y-8">
            {!!money?.overdue && (
              <Link to="?widok=platnosci" className="block rounded-lg bg-destructive-subtle px-4 py-3 text-destructive hover:underline">
                Zaległości: <b>{formatMoney(money.overdueAmount)}</b>
              </Link>
            )}
            <Section title="Grupy">
              {student.studentGroups.length === 0 ? <EmptyState>Nie należy do żadnej grupy. Dodasz go na stronie grupy.</EmptyState> : (
                <RowList>
                  {student.studentGroups.map(({ group: g }) => (
                    <Link key={g.id} to={`/admin/groups/${g.id}`} className="block px-4 py-3 text-sm font-medium outline-none hover:bg-muted/50 focus-visible:bg-muted">{g.name}</Link>
                  ))}
                </RowList>
              )}
            </Section>
            <Section title="Opiekun"><Guardian student={student} /></Section>
          </div>
        </div>
      )}

      {tab === 'obecnosc' && <StudentAttendance studentId={studentId} groupPath={(id) => `/admin/groups/${id}`} onOpenClass={setOpenClassId} />}

      {tab === 'platnosci' && (
        <div className="space-y-4">
          {money && money.total > 0 && (
            <p className="text-sm text-muted-foreground">
              Do zapłaty <b className="font-semibold text-foreground">{formatMoney(money.pendingAmount + money.overdueAmount)}</b>
              {money.overdueAmount > 0 && <>, w tym po terminie <b className="font-semibold text-destructive">{formatMoney(money.overdueAmount)}</b></>}.
              {' '}Zapłacono dotąd {formatMoney(money.paidAmount)}.
            </p>
          )}
          <PaymentsTable payments={payments?.data ?? []} showStudent={false} empty="Ten uczeń nie ma jeszcze płatności." />
        </div>
      )}

      {editing && <UserFormModal open onClose={() => setEditing(false)} editUser={student} fixedRole="STUDENT" />}
      {charging && <PaymentFormModal open studentId={studentId} onClose={() => setCharging(false)} />}
      {openClass && <ClassPanel key={openClass.id} cls={openClass} onClose={() => setOpenClassId('')} />}
    </div>
  );
}
