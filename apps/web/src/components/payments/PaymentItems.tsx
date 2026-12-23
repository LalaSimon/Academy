import type { Payment } from '@/hooks/usePayments';
import { formatMoney } from '@/lib/payments';

/** What the amount consists of: classes, and credit from cancelled ones. */
export function PaymentItems({ payment }: { payment: Payment }) {
  if (payment.items.length === 0) return null;
  return (
    <details className="mt-1 text-sm">
      <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">Z czego wynika kwota</summary>
      <ul className="mt-1.5 max-w-md space-y-1">
        {payment.items.map((i) => {
          const credit = Number(i.amount) < 0;
          const day = i.classDate && new Date(i.classDate).toLocaleDateString('pl-PL');
          return (
            <li key={i.id} className="flex justify-between gap-4 tabular-nums">
              <span>{credit && i.classDate ? 'Nadpłata za ' : ''}{[day, i.description].filter(Boolean).join(', ')}</span>
              <span className="shrink-0">{formatMoney(i.amount, payment.currency)}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
