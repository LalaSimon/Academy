import { ERASE_BLOCKER_LABEL, type EraseBlocker } from '@academy/shared';
import { toast } from 'sonner';
import { useDeleteUser, type User } from './useUsers';

/** Asks first, then erases; when something is still open, says what to settle. */
export function useEraseUser(onErased?: () => void) {
  const { mutate, isPending } = useDeleteUser();

  const erase = (user: Pick<User, 'id' | 'firstName' | 'lastName'>) => {
    const name = `${user.firstName} ${user.lastName}`;
    if (!confirm(`Usunąć dane osoby: ${name}? Tego nie da się cofnąć.\n\nKonto i dane osobowe znikną. Płatności, obecność i odbyte zajęcia zostaną bez nazwiska. Jeśli potrzebujesz ich z nazwiskiem, np. do księgowości, najpierw zrób eksport.`)) return;
    mutate(user.id, {
      onSuccess: () => {
        toast.success('Dane usunięte');
        onErased?.();
      },
      onError: (e) => {
        const blockers = (e as { response?: { data?: { blockers?: EraseBlocker[] } } }).response?.data?.blockers;
        toast.error(`Nie można jeszcze usunąć: ${name}`, {
          description: blockers?.map((b) => ERASE_BLOCKER_LABEL[b]).join(' ') ?? 'Spróbuj ponownie.',
          duration: 10_000,
        });
      },
    });
  };

  return { erase, isPending };
}
