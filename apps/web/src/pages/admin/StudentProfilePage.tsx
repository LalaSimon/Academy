import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ClassStatus, Role } from '@academy/shared';
import { StudentAttendance } from '@/components/attendance/StudentAttendance';
import { ClassList } from '@/components/classes/ClassList';
import { ClassPanel } from '@/components/classes/ClassPanel';
import { BillingHelp } from '@/components/payments/BillingHelp';
import { PaymentFormModal } from '@/components/payments/PaymentFormModal';
import { CreditNotice } from '@/components/payments/PaymentItems';
import { PaymentsTable } from '@/components/payments/PaymentsTable';
import { DatePicker } from '@/components/ui/date-picker';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { PageTabs, usePageTab, type PageTab } from '@/components/ui/page-tabs';
import { RowList, Section } from '@/components/ui/section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EraseUserButton } from '@/components/users/EraseUserButton';
import { UnconfirmedEmail } from '@/components/users/UnconfirmedEmail';
import { UserFormModal } from '@/components/users/UserFormModal';
import { useClass, useClasses } from '@/hooks/useClasses';
import { useAddStudentToGroup, useGroups, useRemoveStudentFromGroup } from '@/hooks/useGroups';
import { useNow } from '@/hooks/useNow';
import { usePayments, usePaymentStats, useRefundCredit } from '@/hooks/usePayments';
import { useLinkParentStudent, useUnlinkParentStudent, useUser, useUsers, type UserDetail } from '@/hooks/useUsers';
import { classEnd } from '@/lib/classes';
import { scheduleLabel } from '@/lib/groups';
import { formatMoney } from '@/lib/payments';
import { startOfDay } from 'date-fns';

const BACK = { to: '/admin/students', label: 'Uczniowie' };
const linkClass = 'text-foreground underline-offset-4 hover:underline';

function Guardian({ student }: { student: UserDetail }) {
  const [parentId, setParentId] = useState('');
  const { parent, consentAt } = student.asStudent[0] ?? {};
  const { data: parents } = useUsers({ role: Role.PARENT, limit: 100 });
  const link = useLinkParentStudent();
  const unlink = useUnlinkParentStudent();
  const onError = () => toast.error('Nie udało się zmienić opiekuna');

  if (parent) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
        <div>
          <Link to={`/admin/students/parents/${parent.id}`} className={`font-medium ${linkClass}`}>{parent.firstName} {parent.lastName}</Link>
          {student.isMinor && (consentAt
            ? <p className="text-muted-foreground">Zgoda na konto: {new Date(consentAt).toLocaleDateString('pl-PL')}</p>
            : <p className="text-warning">Brak zgody na konto. Rodzic zobaczy prośbę po zalogowaniu.</p>)}
        </div>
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
          <SelectContent align="end" className="w-auto max-w-[calc(100vw-2rem)] min-w-(--anchor-width)">
            {parents?.data.map((p) => <SelectItem key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.email})</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" disabled={!parentId || link.isPending} onClick={() => link.mutate({ parentId, studentId: student.id }, { onError })}>Przypisz</Button>
      </div>
    </div>
  );
}

function Groups({ student }: { student: UserDetail }) {
  const [groupId, setGroupId] = useState('');
  const [billFrom, setBillFrom] = useState('');
  // shortcut: pierwsze 100 grup, wyszukiwarka w liście, gdy szkoła przekroczy tę liczbę
  const { data: groups } = useGroups({ limit: 100 });
  const add = useAddStudentToGroup();
  const remove = useRemoveStudentFromGroup();
  const onError = () => toast.error('Nie udało się zmienić grupy');

  const enrolled = new Set(student.studentGroups.map((g) => g.group.id));
  const available = groups?.data.filter((g) => g.isActive && !enrolled.has(g.id)) ?? [];
  const selected = available.find((g) => g.id === groupId);

  const enrol = () => {
    if (!selected) return;
    const full = selected._count.students >= selected.maxStudents;
    if (full && !confirm(`Grupa „${selected.name}” jest pełna (${selected._count.students} z ${selected.maxStudents}). Zapisać mimo to?`)) return;
    add.mutate({ groupId: selected.id, studentId: student.id, billFrom: billFrom || undefined }, { onError, onSuccess: () => { setGroupId(''); setBillFrom(''); toast.success(`Zapisano do grupy ${selected.name}`); } });
  };

  return (
    <div className="space-y-3 text-sm">
      {student.studentGroups.length === 0 ? <p className="text-muted-foreground">Nie należy do żadnej grupy.</p> : (
        <RowList>
          {student.studentGroups.map(({ group: g }) => (
            <div key={g.id} className="flex items-center justify-between gap-2 py-1 pr-2 pl-4">
              <Link to={`/admin/groups/${g.id}`} className="min-w-0 truncate py-2 font-medium underline-offset-4 hover:underline">{g.name}</Link>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Wypisz z grupy: ${g.name}`}
                disabled={remove.isPending}
                onClick={() => confirm(`Wypisać z grupy „${g.name}”?`) && remove.mutate({ groupId: g.id, studentId: student.id }, { onError })}
              >
                Wypisz
              </Button>
            </div>
          ))}
        </RowList>
      )}
      {groups && available.length === 0 ? <p className="text-muted-foreground">Nie ma innych grup do wyboru.</p> : (
        <div className="space-y-2">
          <div className="flex gap-2">
            <Select value={groupId} onValueChange={(v: string | null) => setGroupId(v ?? '')}>
              <SelectTrigger className="min-w-0 flex-1" aria-label="Grupa">
                <SelectValue>{(v: string) => available.find((g) => g.id === v)?.name ?? 'Wybierz grupę'}</SelectValue>
              </SelectTrigger>
              <SelectContent align="end" className="w-auto max-w-[calc(100vw-2rem)] min-w-(--anchor-width)">
                {available.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {[g.name, scheduleLabel(g.schedules), `${g._count.students} z ${g.maxStudents} miejsc`].filter(Boolean).join(', ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" disabled={!selected || add.isPending} onClick={enrol}>Zapisz</Button>
          </div>
          {selected && (
            <div className="space-y-1">
              <Label htmlFor="bill-from">Naliczaj płatności od</Label>
              <DatePicker id="bill-from" value={billFrom} onChange={setBillFrom} placeholder="Od dziś" />
            </div>
          )}
        </div>
      )}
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
  const refundCredit = useRefundCredit();

  const tabs: PageTab[] = [
    { id: 'przeglad', label: 'Przegląd' },
    { id: 'obecnosc', label: 'Obecność' },
    { id: 'platnosci', label: 'Płatności', hint: money?.overdue || undefined },
  ];
  const tab = usePageTab(tabs);

  if (isLoading) return <p className="py-16 text-center text-muted-foreground">Ładowanie…</p>;
  if (!student) return <PageHeader title="Nie znaleziono ucznia" back={BACK} />;

  const next = (upcoming?.data ?? []).filter((c) => c.status !== ClassStatus.CANCELLED && classEnd(c) > now).slice(0, 5);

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
            <UnconfirmedEmail user={student} />
          </>
        }
      >
        <EraseUserButton user={student} listPath={BACK.to} />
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
              <Groups student={student} />
            </Section>
            <Section title="Opiekun"><Guardian student={student} /></Section>
          </div>
        </div>
      )}

      {tab === 'obecnosc' && <StudentAttendance studentId={studentId} groupPath={(id) => `/admin/groups/${id}`} onOpenClass={setOpenClassId} />}

      {tab === 'platnosci' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            {money && money.total > 0 && (
              <p className="text-sm text-muted-foreground">
                Do zapłaty <b className="font-semibold text-foreground">{formatMoney(money.pendingAmount + money.overdueAmount)}</b>
                {money.overdueAmount > 0 && <>, w tym po terminie <b className="font-semibold text-destructive">{formatMoney(money.overdueAmount)}</b></>}.
                {' '}Zapłacono dotąd {formatMoney(money.paidAmount)}.
              </p>
            )}
            <BillingHelp />
          </div>
          <CreditNotice items={payments?.credit}>
            {(amount) => (
              <Button
                variant="outline"
                size="sm"
                className="text-foreground"
                disabled={refundCredit.isPending}
                onClick={() => confirm(`Czy ${amount} wróciło już do ucznia, np. przelewem? Aplikacja sama nie wykonuje zwrotu.`) && refundCredit.mutate(studentId, { onError: () => toast.error('Nie udało się zapisać zwrotu') })}
              >
                Zapisz zwrot
              </Button>
            )}
          </CreditNotice>
          <PaymentsTable payments={payments?.data ?? []} showStudent={false} empty="Ten uczeń nie ma jeszcze płatności." />
        </div>
      )}

      {editing && <UserFormModal open onClose={() => setEditing(false)} editUser={student} fixedRole={Role.STUDENT} />}
      {charging && <PaymentFormModal open studentId={studentId} onClose={() => setCharging(false)} />}
      {openClass && <ClassPanel key={openClass.id} cls={openClass} onClose={() => setOpenClassId('')} />}
    </div>
  );
}
