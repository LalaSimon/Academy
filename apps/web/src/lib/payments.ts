import type { Payment } from '@/hooks/usePayments';

export const PAYMENT_STATUS: Record<Payment['status'], { label: string; className: string }> = {
  PENDING: { label: 'Oczekuje', className: 'bg-warning-subtle text-warning' },
  PAID: { label: 'Zapłacone', className: 'bg-success-subtle text-success' },
  OVERDUE: { label: 'Zaległe', className: 'bg-destructive-subtle text-destructive' },
  REFUNDED: { label: 'Zwrot', className: 'bg-muted text-foreground' },
  CANCELLED: { label: 'Anulowane', className: 'bg-muted text-muted-foreground' },
};

export const formatMoney = (amount: number | string, currency = 'PLN') =>
  new Intl.NumberFormat('pl-PL', { style: 'currency', currency }).format(Number(amount));
