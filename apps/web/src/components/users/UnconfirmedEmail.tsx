import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { isUnconfirmed, useSendConfirmation, type User } from '@/hooks/useUsers';

/** In a profile header; shows nothing once the address is confirmed. */
export function UnconfirmedEmail({ user }: { user: User }) {
  const send = useSendConfirmation();
  if (!isUnconfirmed(user)) return null;

  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <span className="font-medium text-warning">adres niepotwierdzony, nie może się zalogować</span>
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
    </span>
  );
}
