import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

/** Powrót z bramki: komunikat i wyczyszczenie adresu, żeby odświeżenie go nie powtórzyło. */
export function usePaymentReturn() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = params.get('status');
  // StrictMode odpala efekt dwa razy
  const handled = useRef(false);

  useEffect(() => {
    if (!status || handled.current) return;
    handled.current = true;
    setParams(
      (prev) => {
        prev.delete('status');
        prev.delete('session_id');
        return prev;
      },
      { replace: true },
    );
    if (status === 'success') {
      toast.success('Płatność zakończona sukcesem!', { description: 'Status płatności zaktualizuje się za chwilę.' });
      setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['payments'] }), 3000);
    } else if (status === 'cancelled') {
      toast.info('Płatność anulowana.');
    }
  }, [status, setParams, queryClient]);
}
