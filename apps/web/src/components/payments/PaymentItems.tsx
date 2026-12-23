import type { ReactNode } from 'react';
import type { Payment, PaymentItem } from '@/hooks/usePayments';
import { formatMoney } from '@/lib/payments';

function ItemList({ items, currency }: { items: PaymentItem[]; currency?: string }) {
  return (
    <ul className="mt-1.5 max-w-xl space-y-1">
      {items.map((i) => {
        // A credit already names its day and reason
        const day = Number(i.amount) > 0 && i.classDate && new Date(i.classDate).toLocaleDateString('pl-PL');
        return (
          <li key={i.id} className="flex justify-between gap-4 tabular-nums">
            <span>{[day, i.description].filter(Boolean).join(', ')}</span>
            <span className="shrink-0">{formatMoney(i.amount, currency)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** What the amount consists of: classes, and what was deducted. */
export function PaymentItems({ payment }: { payment: Payment }) {
  if (payment.items.length === 0) return null;
  return (
    <details className="mt-1 text-sm">
      <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">Z czego wynika kwota</summary>
      <ItemList items={payment.items} currency={payment.currency} />
    </details>
  );
}

/** Money waiting to lower the next payment, with the reasons. */
export function CreditNotice({ items = [], children }: { items?: PaymentItem[]; children?: (amount: string) => ReactNode }) {
  if (items.length === 0) return null;
  const amount = formatMoney(-items.reduce((sum, i) => sum + Number(i.amount), 0));
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-success-subtle px-4 py-3 text-sm text-success">
      <div className="min-w-0 flex-1 basis-64">
        <p>Do odliczenia od następnej płatności: <b className="font-semibold">{amount}</b></p>
        <ItemList items={items} />
      </div>
      {children?.(amount)}
    </div>
  );
}
