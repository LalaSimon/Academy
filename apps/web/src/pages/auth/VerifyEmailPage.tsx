import { useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout, FormError, TextLink } from '@/components/public/AuthLayout';
import { Button } from '@/components/ui/button';
import { useResendVerification, useVerifyEmail } from '@/hooks/useRegister';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const token = params.get('token');
  const email = (location.state as { email?: string } | null)?.email ?? '';

  const { isSuccess, isError } = useVerifyEmail(token);
  const { mutate: resend, isPending: resending, isSuccess: resent, isError: resendFailed } = useResendVerification();

  useEffect(() => {
    if (isSuccess) {
      const timer = setTimeout(() => navigate('/login'), 2500);
      return () => clearTimeout(timer);
    }
  }, [isSuccess, navigate]);

  if (token) {
    if (isSuccess) {
      return (
        <AuthLayout title="Adres email potwierdzony" intro="Za chwilę przejdziesz do logowania.">
          <TextLink to="/login">Przejdź do logowania</TextLink>
        </AuthLayout>
      );
    }
    if (isError) {
      return (
        <AuthLayout title="Link jest nieprawidłowy lub wygasł" intro="Spróbuj się zalogować. Jeśli adres nadal nie jest potwierdzony, wyślesz stamtąd nowy link.">
          <TextLink to="/login">Przejdź do logowania</TextLink>
        </AuthLayout>
      );
    }
    return <AuthLayout title="Potwierdzamy adres email…" />;
  }

  return (
    <AuthLayout
      title="Sprawdź swoją skrzynkę"
      intro={<>Wysłaliśmy link na {email ? <b className="font-semibold text-foreground">{email}</b> : 'Twój adres email'}. Kliknij go w ciągu 24 godzin, żeby móc się zalogować.</>}
    >
      <div className="space-y-4 text-sm">
        <p>Nie ma wiadomości? Zajrzyj do spamu albo wyślij ją jeszcze raz.</p>
        {resendFailed && <FormError>Nie udało się wysłać linku. Spróbuj ponownie za chwilę.</FormError>}
        {resent
          ? <p role="status" className="font-medium text-success">Link wysłany ponownie!</p>
          : <Button variant="outline" size="lg" onClick={() => resend(email)} disabled={resending || !email}>{resending ? 'Wysyłanie…' : 'Wyślij link ponownie'}</Button>}
        <p className="pt-2"><TextLink to="/login">Wróć do logowania</TextLink></p>
      </div>
    </AuthLayout>
  );
}
