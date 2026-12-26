import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ROLE_LABEL, Role } from '@academy/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCreateUser, useUpdateUser, useUsers, type User } from '@/hooks/useUsers';
import { ChevronDown, ChevronUp } from 'lucide-react';

type AccountType = Exclude<Role, 'STUDENT'> | 'STUDENT_ADULT' | 'STUDENT_MINOR';

interface FormValues {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  // parent section
  parentMode: 'existing' | 'new';
  existingParentId: string;
  parentEmail: string;
  parentPassword: string;
  parentFirstName: string;
  parentLastName: string;
  parentPhone: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  editUser?: User | null;
  fixedRole?: User['role'];
}

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  ...ROLE_LABEL,
  STUDENT_ADULT: 'Uczeń pełnoletni',
  STUDENT_MINOR: 'Uczeń niepełnoletni',
};

function accountTypeFromUser(user: User): AccountType {
  if (user.role === Role.STUDENT) return user.isMinor ? 'STUDENT_MINOR' : 'STUDENT_ADULT';
  return user.role as AccountType;
}

export function UserFormModal({ open, onClose, editUser, fixedRole }: Props) {
  const isEdit = !!editUser;
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const [apiError, setApiError] = useState<string | null>(null);
  const [foundParent, setFoundParent] = useState<Pick<User, 'id' | 'firstName' | 'lastName'> | null>(null);

  // The edited person first: a child must stay a child when only the phone changes
  const defaultAccountType: AccountType = editUser
    ? accountTypeFromUser(editUser)
    : !fixedRole || fixedRole === Role.STUDENT ? 'STUDENT_ADULT' : fixedRole;

  const [accountType, setAccountType] = useState<AccountType>(defaultAccountType);
  const [parentExpanded, setParentExpanded] = useState(false);

  const { data: parentsData } = useUsers({ role: Role.PARENT, limit: 100 });
  const parents = parentsData?.data ?? [];

  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } = useForm<FormValues>({
    defaultValues: { parentMode: 'new', existingParentId: '' },
  });

  const parentMode = watch('parentMode');

  useEffect(() => {
    setApiError(null);
    setFoundParent(null);
    setAccountType(defaultAccountType);
    setParentExpanded(false);

    if (editUser) {
      reset({
        email: editUser.email,
        firstName: editUser.firstName,
        lastName: editUser.lastName,
        phone: editUser.phone ?? '',
        password: '',
        parentMode: 'new',
        existingParentId: '',
        parentEmail: '', parentPassword: '', parentFirstName: '', parentLastName: '', parentPhone: '',
      });
    } else {
      reset({
        email: '', firstName: '', lastName: '', phone: '', password: '',
        parentMode: 'new', existingParentId: '',
        parentEmail: '', parentPassword: '', parentFirstName: '', parentLastName: '', parentPhone: '',
      });
    }
  }, [editUser, open, reset]); // eslint-disable-line

  const roleFromType = (t: AccountType): User['role'] => {
    if (t === 'STUDENT_ADULT' || t === 'STUDENT_MINOR') return Role.STUDENT;
    return t as User['role'];
  };

  const onSubmit = async (data: FormValues, confirmedParentId?: string) => {
    setApiError(null);
    setFoundParent(null);
    try {
      const role = roleFromType(accountType);
      const isMinor = accountType === 'STUDENT_MINOR';

      if (isEdit) {
        await updateUser.mutateAsync({
          id: editUser!.id,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone || undefined,
          role,
          isMinor,
        });
      } else {
        const payload: Parameters<typeof createUser.mutateAsync>[0] = {
          email: data.email,
          password: data.password,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone || undefined,
          role,
          isMinor,
        };

        if (isMinor && parentExpanded) {
          if (confirmedParentId) {
            payload.existingParentId = confirmedParentId;
          } else if (data.parentMode === 'existing' && data.existingParentId) {
            payload.existingParentId = data.existingParentId;
          } else if (data.parentMode === 'new' && data.parentEmail) {
            payload.parentData = {
              email: data.parentEmail,
              password: data.parentPassword,
              firstName: data.parentFirstName,
              lastName: data.parentLastName,
              phone: data.parentPhone || undefined,
            };
          }
        }

        await createUser.mutateAsync(payload);
      }
      onClose();
    } catch (err: unknown) {
      const body = (err as { response?: { data?: { message?: string | string[]; parent?: typeof foundParent } } })?.response?.data;
      const msg = body?.message;
      if (msg === 'PARENT_EXISTS' && body?.parent) setFoundParent(body.parent);
      else if (Array.isArray(msg)) setApiError(msg.join(', '));
      else setApiError(msg ?? 'Wystąpił błąd. Spróbuj ponownie.');
    }
  };

  const accountTypes: AccountType[] = fixedRole
    ? fixedRole === Role.STUDENT && !isEdit ? ['STUDENT_ADULT', 'STUDENT_MINOR'] : [defaultAccountType]
    : [Role.TEACHER, 'STUDENT_ADULT', 'STUDENT_MINOR', Role.PARENT, Role.ADMIN];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edytuj użytkownika' : 'Nowy użytkownik'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit((data) => onSubmit(data))} className="space-y-4 mt-2">

          {/* Account type selector */}
          <div className="space-y-1.5">
            <Label>Typ konta</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {accountTypes.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setAccountType(t); setParentExpanded(false); }}
                  disabled={isEdit && fixedRole !== undefined}
                  className={`px-3 py-2 rounded-xl text-sm font-medium border transition-all ${
                    accountType === t
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/40 text-muted-foreground border-border hover:border-primary'
                  } disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  {ACCOUNT_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
            {accountType === 'STUDENT_MINOR' && (
              <p className="text-xs text-muted-foreground/70 mt-1">
                Uczeń niepełnoletni nie ma dostępu do zakładki płatności — widzi je tylko rodzic.
              </p>
            )}
          </div>

          {/* Student/user fields */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="firstName">Imię</Label>
              <Input id="firstName" {...register('firstName', { required: true })} />
              {errors.firstName && <p className="text-xs text-destructive">Wymagane</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="lastName">Nazwisko</Label>
              <Input id="lastName" {...register('lastName', { required: true })} />
              {errors.lastName && <p className="text-xs text-destructive">Wymagane</p>}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register('email', { required: true })} disabled={isEdit} />
            {errors.email && <p className="text-xs text-destructive">Wymagane</p>}
          </div>

          {!isEdit && (
            <div className="space-y-1">
              <Label htmlFor="password">Hasło</Label>
              <Input id="password" type="password" {...register('password', { required: !isEdit, minLength: 8 })} placeholder="Min. 8 znaków" />
              {errors.password && <p className="text-xs text-destructive">Min. 8 znaków</p>}
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="phone">Telefon (opcjonalnie)</Label>
            <Input id="phone" type="tel" {...register('phone')} />
          </div>

          {/* Parent section — only for minor students on create */}
          {accountType === 'STUDENT_MINOR' && !isEdit && (
            <div className="rounded-xl border border-border overflow-hidden">
              <button
                type="button"
                onClick={() => setParentExpanded((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/30 transition-colors"
              >
                <span>Dodaj rodzica <span className="text-muted-foreground font-normal">(opcjonalnie)</span></span>
                {parentExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {parentExpanded && (
                <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
                  {/* Mode toggle */}
                  <div className="flex rounded-lg border border-border overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => setValue('parentMode', 'existing')}
                      className={`flex-1 px-3 py-2 font-medium transition-colors ${parentMode === 'existing' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/40'}`}
                    >
                      Istniejące konto
                    </button>
                    <button
                      type="button"
                      onClick={() => setValue('parentMode', 'new')}
                      className={`flex-1 px-3 py-2 font-medium transition-colors ${parentMode === 'new' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/40'}`}
                    >
                      Nowe konto
                    </button>
                  </div>

                  {parentMode === 'existing' ? (
                    <div className="space-y-1">
                      <Label>Rodzic</Label>
                      <Select
                        value={watch('existingParentId')}
                        onValueChange={(v: string | null) => v && setValue('existingParentId', v)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Wybierz rodzica" />
                        </SelectTrigger>
                        <SelectContent>
                          {parents.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.firstName} {p.lastName} ({p.email})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Imię rodzica</Label>
                          <Input {...register('parentFirstName')} placeholder="Jan" />
                        </div>
                        <div className="space-y-1">
                          <Label>Nazwisko</Label>
                          <Input {...register('parentLastName')} placeholder="Kowalski" />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label>Email rodzica</Label>
                        <Input type="email" {...register('parentEmail', { onChange: () => setFoundParent(null) })} placeholder="jan@example.com" />
                      </div>
                      <div className="space-y-1">
                        <Label>Hasło rodzica</Label>
                        <Input type="password" {...register('parentPassword', { minLength: 8 })} placeholder="Min. 8 znaków" />
                        {errors.parentPassword && <p className="text-xs text-destructive">Min. 8 znaków</p>}
                      </div>
                      <div className="space-y-1">
                        <Label>Telefon rodzica (opcjonalnie)</Label>
                        <Input type="tel" {...register('parentPhone')} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {foundParent && accountType === 'STUDENT_MINOR' && parentExpanded && parentMode === 'new' && (
            <div role="alert" className="space-y-2 rounded-lg bg-warning-subtle px-4 py-3 text-sm">
              <p className="text-warning">
                <b className="font-semibold">Ten e-mail ma już konto: {foundParent.firstName} {foundParent.lastName}.</b>{' '}
                Przypisać do niego dziecko? Rodzic loguje się dotychczasowym hasłem, a dane wpisane tutaj nie zostaną użyte.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={handleSubmit((data) => onSubmit(data, foundParent.id))}
              >
                Przypisz dziecko
              </Button>
            </div>
          )}

          {apiError && (
            <p className="text-sm text-destructive bg-destructive-subtle px-3 py-2 rounded-lg border border-destructive/25">{apiError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>Anuluj</Button>
            <Button type="submit" disabled={isSubmitting} className="text-primary-foreground" style={{ background: 'var(--primary)' }}>
              {isSubmitting ? 'Zapisywanie...' : isEdit ? 'Zapisz zmiany' : 'Utwórz'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
