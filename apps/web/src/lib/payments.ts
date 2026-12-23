import { PAYMENT_STATUS_LABEL as LABEL, type PaymentStatus } from '@academy/shared';

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; className: string }> = {
  PENDING: { label: LABEL.PENDING, className: 'bg-warning-subtle text-warning' },
  PAID: { label: LABEL.PAID, className: 'bg-success-subtle text-success' },
  OVERDUE: { label: LABEL.OVERDUE, className: 'bg-destructive-subtle text-destructive' },
  REFUNDED: { label: LABEL.REFUNDED, className: 'bg-muted text-foreground' },
  CANCELLED: { label: LABEL.CANCELLED, className: 'bg-muted text-muted-foreground' },
};

export const formatMoney = (amount: number | string, currency = 'PLN') =>
  new Intl.NumberFormat('pl-PL', { style: 'currency', currency }).format(Number(amount));
