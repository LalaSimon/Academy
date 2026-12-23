import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout, Field, FormError, PasswordField } from '@/components/public/AuthLayout';
import { Button } from '@/components/ui/button';
import { useSetupChild } from '@/hooks/useRegister';
import { useAuthStore } from '@/store/auth.store';

export function ParentSetupPage() {
  const navigate = useNavigate();
  const { mutate: setupChild, isPending, error } = useSetupChild();
  const { user, setUser } = useAuthStore();
  const [form, setForm] = useState({ firstName: '', lastName: '', password: '' });

  const field = (name: keyof typeof form) => ({
    id: name,
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setupChild(form, {
      onSuccess: (child) => {
        if (user) setUser({ ...user, needsChildSetup: false });
        navigate('/parent/dashboard', {
          state: { childEmail: child.email, childName: `${child.firstName} ${child.lastName}` },
        });
      },
    });
  };

  const apiError = (error as { response?: { data?: { message?: string } } } | null)?.response?.data?.message;

  return (
    <AuthLayout
      title="Skonfiguruj konto dziecka"
      intro={<>Cześć, {user?.firstName}! Dziecko dostanie własny login w formacie <span className="font-medium text-foreground">imie.nazwisko@academy.pl</span>. Robisz to tylko raz.</>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field {...field('firstName')} label="Imię dziecka" autoComplete="off" required placeholder="Jan" />
          <Field {...field('lastName')} label="Nazwisko dziecka" autoComplete="off" required placeholder="Kowalski" />
        </div>
        <PasswordField {...field('password')} label="Hasło dla dziecka" autoComplete="new-password" minLength={8} placeholder="Min. 8 znaków" hint="Zapamiętaj je. Dziecko będzie się nim logować." />
        {error && <FormError>{apiError === 'CHILD_ALREADY_SET' ? 'Konto dziecka zostało już skonfigurowane.' : 'Coś poszło nie tak. Spróbuj ponownie.'}</FormError>}
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>{isPending ? 'Tworzenie konta…' : 'Utwórz konto dziecka'}</Button>
      </form>
    </AuthLayout>
  );
}
