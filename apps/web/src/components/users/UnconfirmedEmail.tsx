import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { isUnconfirmed, useSendConfirmation, type User } from '@/hooks/useUsers';

/** A bar under the profile header; shows nothing once the address is confirmed. */
export function UnconfirmedEmail({ user }: { user: User }) {
  const send = useSendConfirmation();
  if (!isUnconfirmed(user)) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-warning-subtle px-4 py-3 text-sm">
      <p className="text-warning"><b className="font-semibold">Adres e-mail niepotwierdzony.</b> Bez potwierdzenia ta osoba się nie zaloguje.</p>
      <Button
        variant="outline"
        size="sm"
        disabled={send.isPending}
        onClick={() => send.mutate(user.id, {
          onSuccess: () => toast.success(`Link wysłany na ${user.email}`, { description: 'Jest ważny 24 godziny. Poprzedni link przestał działać.' }),
          onError: () => toast.error('Nie udało się wysłać linku', { description: 'Odśwież stronę i spróbuj ponownie.' }),
        })}
      >
        {send.isPending ? 'Wysyłam…' : 'Wyślij link potwierdzający'}
      </Button>
    </div>
  );
}
