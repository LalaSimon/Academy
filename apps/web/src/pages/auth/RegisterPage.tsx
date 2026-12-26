import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout, Field, FormError, PasswordField, TextLink } from '@/components/public/AuthLayout';
import { Button } from '@/components/ui/button';
import { useRegister } from '@/hooks/useRegister';
import { cn } from '@/lib/utils';

type AccountType = 'student' | 'parent';

const ACCOUNT_TYPES: { type: AccountType; label: string; description: string }[] = [
  { type: 'student', label: 'Uczeń dorosły', description: 'Zapisuję siebie' },
  { type: 'parent', label: 'Rodzic', description: 'Zapisuję dziecko' },
];

export function RegisterPage() {
  const navigate = useNavigate();
  const { mutate: register, isPending, error } = useRegister();
  const [accountType, setAccountType] = useState<AccountType>('student');
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '' });

  const field = (name: keyof typeof form) => ({
    id: name,
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    register({ ...form, accountType }, { onSuccess: () => navigate('/verify-email', { state: { email: form.email } }) });
  };

  const apiError = (error as { response?: { data?: { message?: string } } } | null)?.response?.data?.message;

  return (
    <AuthLayout title="Załóż konto" intro={<>Masz już konto? <TextLink to="/login">Zaloguj się</TextLink></>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div role="group" aria-label="Rodzaj konta" className="grid grid-cols-2 gap-2">
          {ACCOUNT_TYPES.map(({ type, label, description }) => (
            <button
              key={type}
              type="button"
              aria-pressed={accountType === type}
              onClick={() => setAccountType(type)}
              className={cn(
                'rounded-lg border bg-card px-3.5 py-3 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                accountType === type ? 'border-primary ring-1 ring-primary' : 'border-input hover:bg-muted',
              )}
            >
              <span className="block font-semibold">{label}</span>
              <span className="block text-muted-foreground">{description}</span>
            </button>
          ))}
        </div>
        {accountType === 'parent' && (
          <p className="rounded-lg bg-muted px-4 py-3 text-sm leading-relaxed">
            Jako rodzic podaj tu swoje dane. Konto dziecka utworzysz po pierwszym logowaniu.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field {...field('firstName')} label="Imię" autoComplete="given-name" required placeholder="Jan" />
          <Field {...field('lastName')} label="Nazwisko" autoComplete="family-name" required placeholder="Kowalski" />
        </div>
        <Field {...field('email')} type="email" label="Adres email" autoComplete="email" required placeholder="jan@example.com" />
        <Field {...field('phone')} type="tel" label={<>Telefon <span className="font-normal text-muted-foreground">(opcjonalnie)</span></>} autoComplete="tel" placeholder="+48 123 456 789" />
        <PasswordField {...field('password')} label="Hasło" autoComplete="new-password" minLength={8} placeholder="Min. 8 znaków" />
        {error && <FormError>{apiError === 'EMAIL_TAKEN' ? 'Ten adres email jest już zajęty.' : 'Coś poszło nie tak. Spróbuj ponownie.'}</FormError>}
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>{isPending ? 'Tworzenie konta…' : 'Załóż konto'}</Button>
      </form>
      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">Po rejestracji skontaktujemy się w sprawie grupy i terminów. Co robimy z danymi, opisuje <TextLink to="/polityka-prywatnosci" target="_blank">polityka prywatności</TextLink>.</p>
    </AuthLayout>
  );
}
