import { BrowserRouter } from 'react-router-dom';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PaymentsPage } from '../PaymentsPage';
import type { Payment } from '@/hooks/usePayments';

// ── Mocks ──────────────────────────────────────────────────────────────────

vi.mock('framer-motion', () => {
  const cache: Record<string, unknown> = {};
  return {
    motion: new Proxy(
      {},
      {
        get: (_t: object, tag: string) => {
          if (!cache[tag]) {
            const Tag = tag as keyof JSX.IntrinsicElements;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            cache[tag] = ({ children, ...rest }: any) => <Tag {...rest}>{children}</Tag>;
          }
          return cache[tag];
        },
      },
    ),
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  };
});

vi.mock('@/components/payments/PaymentFormModal', () => ({
  PaymentFormModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="payment-modal" /> : null,
}));

// `vi.mock` jest hoistowany ponad deklaracje zmiennych, więc wszystko, czego
// używają fabryki, musi powstać w `vi.hoisted`.
const h = vi.hoisted(() => ({
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
  invalidate: vi.fn(),
  query: vi.fn(),
  updateStatus: vi.fn(),
  remove: vi.fn(),
  checkout: vi.fn(),
  // Mutowalny kontener — testy podmieniają zawartość przed renderem.
  state: {
    payments: [] as unknown[],
    stats: undefined as unknown,
  },
}));

vi.mock('sonner', () => ({ toast: h.toast }));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: h.invalidate }),
}));

vi.mock('@/components/reports/ExportButton', () => ({ ExportButton: () => null }));

vi.mock('@/hooks/usePayments', () => ({
  usePayments: (query: unknown) => (h.query(query), {
    data: {
      data: h.state.payments,
      total: h.state.payments.length,
      page: 1,
      limit: 25,
      totalPages: 1,
    },
    isLoading: false,
  }),
  usePaymentStats: () => ({ data: h.state.stats }),
  useUpdatePaymentStatus: () => ({ mutate: h.updateStatus }),
  useDeletePayment: () => ({ mutate: h.remove }),
  useCheckoutPayment: () => ({ mutateAsync: h.checkout }),
}));

// ── Fixtures ───────────────────────────────────────────────────────────────

function makePayment(over: Partial<Payment> = {}): Payment {
  return {
    id: 'p1',
    studentId: 's1',
    amount: '150.00',
    currency: 'PLN',
    description: 'Kurs angielskiego',
    items: [],
    status: 'PENDING',
    dueDate: '2026-08-10T00:00:00.000Z',
    paidAt: null,
    periodStart: null,
    periodEnd: null,
    externalId: null,
    paymentProvider: null,
    createdAt: '2026-07-01T00:00:00.000Z',
    student: { id: 's1', firstName: 'Anna', lastName: 'Nowak', email: 'anna@test.pl' },
    ...over,
  };
}

describe('PaymentsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.state.payments = [];
    h.state.stats = undefined;
    window.history.replaceState({}, '', '/admin/payments');
  });

  it('renderuje listę płatności', () => {
    h.state.payments = [
      makePayment(),
      makePayment({ id: 'p2', description: 'Materiały', student: { id: 's2', firstName: 'Jan', lastName: 'Kowalski', email: 'jan@test.pl' } }),
    ];
    render(<PaymentsPage />, { wrapper: BrowserRouter });

    expect(screen.getByRole('cell', { name: 'Kurs angielskiego' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Materiały' })).toBeInTheDocument();
  });

  it('szuka w całej bazie, nie tylko na widocznej stronie', async () => {
    render(<PaymentsPage />, { wrapper: BrowserRouter });
    fireEvent.change(screen.getByPlaceholderText(/szukaj/i), { target: { value: ' Kowalski ' } });
    await waitFor(() => expect(h.query).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Kowalski', page: 1 })));
  });

  it('zakładki pokazują kwoty i zawężają listę do statusu', () => {
    h.state.stats = { total: 10, paid: 6, pending: 3, overdue: 1, totalAmount: 10000, paidAmount: 6000, pendingAmount: 2500, overdueAmount: 1500 };
    render(<PaymentsPage />, { wrapper: BrowserRouter });
    expect(screen.getByRole('link', { name: /Oczekują.*2.?500,00/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Zaległe.*1.?500,00/ }));
    expect(h.query).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'OVERDUE' }));
  });

  describe('usuwanie płatności', () => {
    beforeEach(() => {
      h.state.payments = [makePayment()];
    });

    it('usuwa po potwierdzeniu', () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      render(<PaymentsPage />, { wrapper: BrowserRouter });

      fireEvent.click(screen.getByTitle('Usuń'));
      expect(h.remove).toHaveBeenCalledWith('p1');
    });

    it('NIE usuwa, gdy użytkownik anuluje potwierdzenie', () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      render(<PaymentsPage />, { wrapper: BrowserRouter });

      fireEvent.click(screen.getByTitle('Usuń'));
      expect(h.remove).not.toHaveBeenCalled();
    });
  });

  // Powrót z bramki Stripe — parametr `?status=` w URL-u. Regresja z Fazy 2.1:
  // status musi zniknąć z adresu, żeby odświeżenie strony nie powtórzyło toastu.
  describe('powrót ze Stripe', () => {
    it('pokazuje sukces i czyści parametr z URL-a', () => {
      window.history.replaceState({}, '', '/admin/payments?status=success');
      render(<PaymentsPage />, { wrapper: BrowserRouter });

      expect(h.toast.success).toHaveBeenCalled();
      expect(window.location.search).toBe('');
    });

    it('pokazuje informację o anulowaniu', () => {
      window.history.replaceState({}, '', '/admin/payments?status=cancelled');
      render(<PaymentsPage />, { wrapper: BrowserRouter });

      expect(h.toast.info).toHaveBeenCalledWith('Płatność anulowana.');
      expect(window.location.search).toBe('');
    });

    it('nie pokazuje nic, gdy wracamy bez parametru', () => {
      render(<PaymentsPage />, { wrapper: BrowserRouter });

      expect(h.toast.success).not.toHaveBeenCalled();
      expect(h.toast.info).not.toHaveBeenCalled();
    });
  });

  describe('modal tworzenia płatności', () => {
    it('otwiera się po kliknięciu przycisku', async () => {
      render(<PaymentsPage />, { wrapper: BrowserRouter });
      expect(screen.queryByTestId('payment-modal')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /nowa płatność/i }));
      await waitFor(() => expect(screen.getByTestId('payment-modal')).toBeInTheDocument());
    });
  });

  it('explains the billing rules', async () => {
    render(<PaymentsPage />, { wrapper: BrowserRouter });
    fireEvent.click(screen.getByRole('button', { name: 'Jak działa naliczanie?' }));
    expect(await screen.findByRole('dialog', { name: 'Jak działa naliczanie' })).toHaveTextContent('do 14. dnia miesiąca');
  });
});
