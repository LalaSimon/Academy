import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout, FormError, PasswordField, TextLink } from '@/components/public/AuthLayout';
import { Button } from '@/components/ui/button';
import { useResetPassword } from '@/hooks/useRegister';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const { mutate, isPending, isSuccess, error } = useResetPassword();

  useEffect(() => {
    if (isSuccess) {
      const timer = setTimeout(() => navigate('/login'), 2500);
      return () => clearTimeout(timer);
    }
  }, [isSuccess, navigate]);

  if (!token) {
    return (
      <AuthLayout title="Link jest niekompletny" intro="Otwórz go jeszcze raz z wiadomości albo poproś o nowy.">
        <TextLink to="/forgot-password">Wyślij nowy link</TextLink>
      </AuthLayout>
    );
  }
  if (isSuccess) {
    return (
      <AuthLayout title="Hasło zmienione" intro="Za chwilę przejdziesz do logowania.">
        <TextLink to="/login">Przejdź do logowania</TextLink>
      </AuthLayout>
    );
  }

  const apiError = (error as { response?: { data?: { message?: string } } } | null)?.response?.data?.message;
  const linkExpired = apiError === 'INVALID_TOKEN' || apiError === 'TOKEN_EXPIRED';

  return (
    <AuthLayout title="Ustaw nowe hasło">
      <form onSubmit={(e) => { e.preventDefault(); mutate({ token, password }); }} className="space-y-4">
        <PasswordField id="password" label="Nowe hasło" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 8 znaków" />
        {error && (
          <FormError>
            {linkExpired
              ? <>Link jest nieprawidłowy lub wygasł. <TextLink to="/forgot-password" className="font-medium underline underline-offset-4">Wyślij nowy</TextLink></>
              : 'Nie udało się zmienić hasła. Spróbuj ponownie.'}
          </FormError>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>{isPending ? 'Zapisywanie…' : 'Ustaw hasło'}</Button>
      </form>
    </AuthLayout>
  );
}
