import { Link } from 'react-router-dom';
import { ExternalLink, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PaymentStatus } from '@academy/shared';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCheckoutPayment, useDeletePayment, useUpdatePaymentStatus, type Payment } from '@/hooks/usePayments';
import { useRowLink } from '@/hooks/useRowLink';
import { PaymentItems } from './PaymentItems';
import { formatMoney, PAYMENT_STATUS } from '@/lib/payments';
import { cn } from '@/lib/utils';

const th = 'px-4 py-2.5 text-left text-sm font-medium text-muted-foreground';

/** Płatności z edycją statusu: lista główna i profil ucznia (wtedy bez kolumny z nazwiskiem). */
export function PaymentsTable({ payments, showStudent = true, empty }: { payments: Payment[]; showStudent?: boolean; empty: string }) {
  const rowLink = useRowLink();
  const updateStatus = useUpdatePaymentStatus();
  const deletePayment = useDeletePayment();
  const checkout = useCheckoutPayment();

  const pay = async (payment: Payment) => {
    toast.info('Przekierowuję do bramki płatności...');
    const returnUrl = `${window.location.origin}/admin/payments`;
    const { checkoutUrl } = await checkout.mutateAsync({ id: payment.id, returnUrl });
    window.location.href = checkoutUrl;
  };

  if (payments.length === 0) return <EmptyState>{empty}</EmptyState>;

  return (
    <div className="relative overflow-x-auto rounded-lg border border-border bg-card">
      <table className={cn('w-full table-fixed text-sm', showStudent ? 'sm:min-w-[820px]' : 'sm:min-w-[640px]')}>
        <thead className="border-b border-border">
          <tr>
            {showStudent && <th className={cn(th, 'sm:w-[21%]')}>Uczeń</th>}
            <th className={cn(th, showStudent && 'hidden sm:table-cell')}>Za co</th>
            <th className={cn(th, 'hidden w-28 sm:table-cell')}>Termin</th>
            <th className={cn(th, 'w-24 px-2 text-right sm:w-32 sm:px-4')}>Kwota</th>
            <th className={cn(th, 'w-32 px-2 sm:w-44 sm:px-4')}>Status</th>
            <th className="hidden w-24 sm:table-cell"><span className="sr-only">Akcje</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {payments.map((p) => {
            const path = `/admin/students/${p.studentId}?widok=platnosci`;
            return (
              <tr key={p.id} onClick={showStudent ? rowLink(path) : undefined} className={cn('hover:bg-muted/50', showStudent && 'cursor-pointer')}>
                {showStudent && (
                  <td className="px-4 py-3 font-medium sm:truncate">
                    <Link to={path} className="underline-offset-4 hover:underline">{p.student.firstName} {p.student.lastName}</Link>
                    <span className="line-clamp-2 font-normal text-muted-foreground sm:hidden">{p.description}</span>
                  </td>
                )}
                <td className={cn('px-4 py-3', showStudent && 'hidden truncate sm:table-cell')} title={p.description}>
                  {p.description}
                  {!showStudent && <PaymentItems payment={p} />}
                </td>
                <td className="hidden px-4 py-3 text-muted-foreground tabular-nums sm:table-cell">{new Date(p.dueDate).toLocaleDateString('pl-PL')}</td>
                <td className="px-2 py-3 text-right font-medium sm:px-4 tabular-nums">{formatMoney(p.amount, p.currency)}</td>
                <td className="px-2 py-2 sm:px-4">
                  <Select value={p.status} onValueChange={(v: PaymentStatus | null) => v && updateStatus.mutate({ id: p.id, status: v })}>
                    <SelectTrigger size="sm" className={cn('w-28 border-transparent sm:w-36 font-medium', PAYMENT_STATUS[p.status].className)} aria-label={`Status: ${p.description}`}>
                      <SelectValue>{(v: PaymentStatus) => PAYMENT_STATUS[v].label}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PAYMENT_STATUS).map(([k, s]) => <SelectItem key={k} value={k}>{s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </td>
                <td className="hidden px-2 py-2 sm:table-cell">
                  <div className="flex justify-end">
                    {p.status === PaymentStatus.PENDING && (
                      <Button variant="ghost" size="icon-sm" title="Płać przez Przelewy24" onClick={() => void pay(p)}><ExternalLink /></Button>
                    )}
                    {/* Billed from classes: deleting would only bring it back, cancelling does not */}
                    {p.items.length === 0 && (
                      <Button variant="ghost" size="icon-sm" title="Usuń" onClick={() => confirm('Usunąć tę płatność?') && deletePayment.mutate(p.id)}><Trash2 /></Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
