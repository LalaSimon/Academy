import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Role } from '@academy/shared';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, RowList, Section } from '@/components/ui/section';
import { EraseUserButton } from '@/components/users/EraseUserButton';
import { UnconfirmedEmail } from '@/components/users/UnconfirmedEmail';
import { UserFormModal } from '@/components/users/UserFormModal';
import { useUnlinkParentStudent, useUser } from '@/hooks/useUsers';

const BACK = { to: '/admin/students?widok=rodzice', label: 'Rodzice' };
const linkClass = 'text-foreground underline-offset-4 hover:underline';

export function ParentProfilePage() {
  const { parentId = '' } = useParams<{ parentId: string }>();
  const [editing, setEditing] = useState(false);
  const { data: parent, isLoading } = useUser(parentId);
  const unlink = useUnlinkParentStudent();

  if (isLoading) return <p className="py-16 text-center text-muted-foreground">Ładowanie…</p>;
  if (!parent) return <PageHeader title="Nie znaleziono rodzica" back={BACK} />;

  return (
    <div className="space-y-6">
      <PageHeader
        back={BACK}
        title={`${parent.firstName} ${parent.lastName}`}
        meta={
          <>
            <a href={`mailto:${parent.email}`} className={linkClass}>{parent.email}</a>
            {parent.phone && <a href={`tel:${parent.phone}`} className={linkClass}>{parent.phone}</a>}
            {!parent.isActive && <span className="font-medium text-warning">konto nieaktywne</span>}
            <UnconfirmedEmail user={parent} />
          </>
        }
      >
        <EraseUserButton user={parent} listPath={BACK.to} />
        <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> Edytuj</Button>
      </PageHeader>

      <div className="max-w-2xl">
        <Section title="Dzieci">
          {parent.asParent.length === 0 ? <EmptyState>Nie ma przypisanych dzieci.</EmptyState> : (
            <RowList>
              {parent.asParent.map(({ student, consentAt }) => {
                const name = `${student.firstName} ${student.lastName}`;
                return (
                  <div key={student.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <Link to={`/admin/students/${student.id}`} className={`font-medium ${linkClass}`}>{name}</Link>
                      {student.isMinor && (consentAt
                        ? <p className="text-muted-foreground">Zgoda na konto: {new Date(consentAt).toLocaleDateString('pl-PL')}</p>
                        : <p className="text-warning">Brak zgody na konto</p>)}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Odłącz: ${name}`}
                      disabled={unlink.isPending}
                      onClick={() => confirm(`Odłączyć dziecko: ${name}? Rodzic straci dostęp do jego danych.`) && unlink.mutate({ parentId, studentId: student.id }, { onError: () => toast.error('Nie udało się odłączyć dziecka') })}
                    >
                      Odłącz
                    </Button>
                  </div>
                );
              })}
            </RowList>
          )}
        </Section>
      </div>

      {editing && <UserFormModal open onClose={() => setEditing(false)} editUser={parent} fixedRole={Role.PARENT} />}
    </div>
  );
}
