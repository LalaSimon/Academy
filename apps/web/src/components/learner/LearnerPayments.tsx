import { toast } from 'sonner';
import { PaymentItems } from '@/components/payments/PaymentItems';
import { Button } from '@/components/ui/button';
import { EmptyState, RowList, Section } from '@/components/ui/section';
import { useCheckoutPayment, usePayments, type Payment } from '@/hooks/usePayments';
import { usePaymentReturn } from '@/hooks/usePaymentReturn';
import { formatMoney, PAYMENT_STATUS } from '@/lib/payments';
import { cn } from '@/lib/utils';

const date = (d: string) => new Date(d).toLocaleDateString('pl-PL');

function Row({ payment: p, onPay, busy }: { payment: Payment; onPay?: () => void; busy?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-sm">
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-medium">{p.description}</p>
        <p className={p.status === 'OVERDUE' ? 'text-destructive' : 'text-muted-foreground'}>
          {p.paidAt ? `Zapłacono ${date(p.paidAt)}` : `${p.status === 'OVERDUE' ? 'Termin minął' : 'Termin'} ${date(p.dueDate)}`}
        </p>
        <PaymentItems payment={p} />
      </div>
      <span className="font-semibold tabular-nums">{formatMoney(p.amount, p.currency)}</span>
      {onPay ? <Button disabled={busy} onClick={onPay}>Zapłać</Button> : (
        <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium', PAYMENT_STATUS[p.status].className)}>{PAYMENT_STATUS[p.status].label}</span>
      )}
    </div>
  );
}

/** Najpierw to, co trzeba zapłacić; historia niżej. `returnPath` bez parametrów, bo API dopisuje własne. */
export function LearnerPayments({ studentId, returnPath }: { studentId: string; returnPath: string }) {
  usePaymentReturn();
  const { data, isLoading, isError } = usePayments({ studentId, limit: 100 });
  const checkout = useCheckoutPayment();

  const pay = async (id: string) => {
    try {
      toast.info('Przekierowuję do bramki płatności...');
      const { checkoutUrl } = await checkout.mutateAsync({ id, returnUrl: `${window.location.origin}${returnPath}` });
      window.location.href = checkoutUrl;
    } catch {
      toast.error('Nie udało się otworzyć bramki płatności');
    }
  };

  if (isError) return <p role="alert" className="text-sm text-destructive">Nie udało się pobrać płatności.</p>;
  if (isLoading || !data) return <p className="text-sm text-muted-foreground">Ładowanie…</p>;

  const isDue = (p: Payment) => p.status === 'PENDING' || p.status === 'OVERDUE';
  // API zwraca najdalszy termin pierwszy, a płaci się od najbliższego
  const due = data.data.filter(isDue).reverse();
  const history = data.data.filter((p) => !isDue(p));

  return (
    <div className="space-y-8">
      {data.credit > 0 && (
        <p className="rounded-lg bg-success-subtle px-4 py-3 text-sm text-success">
          Nadpłata <b className="font-semibold">{formatMoney(data.credit)}</b> obniży następną płatność.
        </p>
      )}
      <Section title={due.length > 0 ? `Do zapłaty: ${formatMoney(due.reduce((sum, p) => sum + Number(p.amount), 0))}` : 'Do zapłaty'}>
        {due.length === 0 ? <EmptyState>Wszystko opłacone.</EmptyState> : (
          <RowList>{due.map((p) => <Row key={p.id} payment={p} busy={checkout.isPending} onPay={() => void pay(p.id)} />)}</RowList>
        )}
      </Section>
      {history.length > 0 && (
        <Section title="Historia">
          <RowList>{history.map((p) => <Row key={p.id} payment={p} />)}</RowList>
        </Section>
      )}
    </div>
  );
}
