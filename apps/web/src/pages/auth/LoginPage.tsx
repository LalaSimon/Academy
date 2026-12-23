import { useState } from 'react';
import { AuthLayout, Field, FormError, PasswordField, TextLink } from '@/components/public/AuthLayout';
import { Button } from '@/components/ui/button';
import { useLogin } from '@/hooks/useAuth';

type LoginError = { response?: { status?: number; data?: { message?: string } } } | null;

function errorText(error: LoginError) {
  if (error?.response?.status === 429) return 'Za dużo prób logowania. Odczekaj chwilę i spróbuj ponownie.';
  if (error && (!error.response || (error.response.status ?? 0) >= 500)) return 'Nie udało się połączyć. Spróbuj ponownie za chwilę.';
  return 'Nieprawidłowy email lub hasło.';
}

export function LoginPage() {
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setUnverifiedEmail('');
    login.mutate(
      { email, password },
      {
        onError: (err) => {
          if ((err as LoginError)?.response?.data?.message === 'EMAIL_NOT_VERIFIED') setUnverifiedEmail(email);
        },
      },
    );
  };

  return (
    <AuthLayout title="Zaloguj się" intro={<>Nie masz konta? <TextLink to="/register">Zarejestruj się</TextLink></>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field id="email" type="email" label="Adres email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jan@example.com" />
        <PasswordField id="password" label="Hasło" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        {unverifiedEmail ? (
          <div role="alert" className="space-y-1 rounded-lg bg-warning-subtle px-4 py-3 text-sm text-warning">
            <p>Adres email nie został jeszcze potwierdzony.</p>
            <TextLink to="/verify-email" state={{ email: unverifiedEmail }} className="font-medium underline underline-offset-4">Wyślij link weryfikacyjny ponownie</TextLink>
          </div>
        ) : login.isError && <FormError>{errorText(login.error as LoginError)}</FormError>}
        <Button type="submit" size="lg" className="w-full" disabled={login.isPending}>{login.isPending ? 'Logowanie…' : 'Zaloguj się'}</Button>
      </form>
      <p className="mt-5 text-sm"><TextLink to="/forgot-password">Nie pamiętasz hasła?</TextLink></p>
    </AuthLayout>
  );
}
