import type { PaymentStatus } from '@academy/shared';
import { keepPreviousData, useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface PaymentItem {
  id: string;
  description: string;
  classDate: string | null;
  /** Negative: lowers the payment, the description says why. */
  amount: string;
}

export interface Payment {
  id: string;
  studentId: string;
  amount: string;
  currency: string;
  description: string;
  status: PaymentStatus;
  dueDate: string;
  paidAt: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  externalId: string | null;
  paymentProvider: string | null;
  createdAt: string;
  /** Empty for payments entered by hand. */
  items: PaymentItem[];
  student: { id: string; firstName: string; lastName: string; email: string };
}

export interface PaymentStats {
  total: number;
  paid: number;
  pending: number;
  overdue: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  overdueAmount: number;
}

interface PaymentsQuery {
  studentId?: string;
  groupId?: string;
  search?: string;
  status?: PaymentStatus;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
  enabled?: boolean;
}

const PAYMENTS_KEY = 'payments';

/** Lista uczniów pokazuje kwotę zaległą, więc odświeża się razem z płatnościami. */
const invalidatePayments = (qc: QueryClient) =>
  Promise.all([
    qc.invalidateQueries({ queryKey: [PAYMENTS_KEY] }),
    qc.invalidateQueries({ queryKey: ['users'] }),
  ]);

export function usePayments({ enabled = true, ...query }: PaymentsQuery = {}) {
  return useQuery({
    queryKey: [PAYMENTS_KEY, query],
    placeholderData: keepPreviousData,
    queryFn: () =>
      api
        .get<{ data: Payment[]; total: number; page: number; limit: number; credit: PaymentItem[] }>('/payments', { params: query })
        .then((r) => r.data),
    enabled,
  });
}

export function usePaymentStats(query: { from?: string; to?: string; studentId?: string } = {}) {
  return useQuery({
    queryKey: [PAYMENTS_KEY, 'stats', query],
    queryFn: () => api.get<PaymentStats>('/payments/stats', { params: query }).then((r) => r.data),
  });
}

export function usePayment(id: string) {
  return useQuery({
    queryKey: [PAYMENTS_KEY, id],
    queryFn: () => api.get<Payment>(`/payments/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useCreatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      studentId: string;
      amount: string;
      description: string;
      dueDate: string;
      currency?: string;
      periodStart?: string;
      periodEnd?: string;
    }) => api.post<Payment>('/payments', data).then((r) => r.data),
    onSuccess: () => invalidatePayments(qc),
  });
}

export function useCreateBulkPayments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      groupId: string;
      amount: string;
      description: string;
      dueDate: string;
      currency?: string;
      periodStart?: string;
      periodEnd?: string;
    }) => api.post<Payment[]>('/payments/bulk', data).then((r) => r.data),
    onSuccess: () => invalidatePayments(qc),
  });
}

export function useUpdatePaymentStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: PaymentStatus }) =>
      api.patch<Payment>(`/payments/${id}/status`, { status }).then((r) => r.data),
    onSuccess: () => invalidatePayments(qc),
  });
}

/** The credit was paid back outside the app and must not lower the next payment. */
export function useRefundCredit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (studentId: string) => api.post(`/payments/credit/${studentId}/refund`),
    onSuccess: () => invalidatePayments(qc),
  });
}

export function useDeletePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/payments/${id}`),
    onSuccess: () => invalidatePayments(qc),
  });
}

export function useCheckoutPayment() {
  return useMutation({
    mutationFn: ({ id, returnUrl }: { id: string; returnUrl: string }) =>
      api.post<{ checkoutUrl: string }>(`/payments/${id}/checkout`, { returnUrl }).then((r) => r.data),
  });
}
