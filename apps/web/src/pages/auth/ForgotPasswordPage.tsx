import { useState } from 'react';
import { AuthLayout, Field, FormError, TextLink } from '@/components/public/AuthLayout';
import { Button } from '@/components/ui/button';
import { useForgotPassword } from '@/hooks/useRegister';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const { mutate, isPending, isSuccess, isError } = useForgotPassword();

  if (isSuccess) {
    return (
      <AuthLayout
        title="Sprawdź swoją skrzynkę"
        intro={<>Jeśli konto <b className="font-semibold text-foreground">{email}</b> istnieje, wysłaliśmy na nie link do ustawienia nowego hasła. Link działa przez godzinę.</>}
      >
        <TextLink to="/login">Wróć do logowania</TextLink>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Nie pamiętasz hasła?" intro="Podaj adres email, a wyślemy Ci link do ustawienia nowego.">
      <form onSubmit={(e) => { e.preventDefault(); mutate(email); }} className="space-y-4">
        <Field id="email" type="email" label="Adres email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jan@example.com" />
        {isError && <FormError>Nie udało się wysłać linku. Spróbuj ponownie za chwilę.</FormError>}
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>{isPending ? 'Wysyłanie…' : 'Wyślij link'}</Button>
      </form>
      <p className="mt-5 text-sm"><TextLink to="/login">Wróć do logowania</TextLink></p>
    </AuthLayout>
  );
}
