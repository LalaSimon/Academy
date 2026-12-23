import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LearnerPayments } from '../LearnerPayments';

const h = vi.hoisted(() => ({ checkout: vi.fn(), payments: [] as unknown[] }));

vi.mock('sonner', () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() } }));
vi.mock('@/hooks/usePaymentReturn', () => ({ usePaymentReturn: () => undefined }));
vi.mock('@/hooks/usePayments', () => ({
  usePayments: () => ({ data: { data: h.payments }, isLoading: false, isError: false }),
  useCheckoutPayment: () => ({ mutateAsync: h.checkout, isPending: false }),
}));

const payment = (id: string, status: string, amount: string, dueDate: string) => ({
  id, status, amount, dueDate, description: id, currency: 'PLN', paidAt: status === 'PAID' ? dueDate : null,
});

describe('LearnerPayments', () => {
  it('sumuje zaległe i oczekujące, płaci się tylko za nie, od najbliższego terminu', () => {
    h.checkout.mockResolvedValue({ checkoutUrl: '#' });
    // Kolejność z API: najdalszy termin pierwszy
    h.payments = [
      payment('Styczeń', 'PENDING', '200', '2027-01-06'),
      payment('Grudzień', 'OVERDUE', '100', '2026-12-06'),
      payment('Listopad', 'PAID', '900', '2026-11-06'),
    ];
    render(<MemoryRouter><LearnerPayments studentId="s1" returnPath="/student/payments" /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: /Do zapłaty: 300,00/ })).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'Zapłać' });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    expect(h.checkout).toHaveBeenCalledWith({ id: 'Grudzień', returnUrl: `${window.location.origin}/student/payments` });
  });
});
