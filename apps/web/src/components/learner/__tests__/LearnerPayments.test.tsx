import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LearnerPayments } from '../LearnerPayments';

const h = vi.hoisted(() => ({ checkout: vi.fn(), payments: [] as unknown[], credit: [] as unknown[] }));

vi.mock('sonner', () => ({ toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() } }));
vi.mock('@/hooks/usePaymentReturn', () => ({ usePaymentReturn: () => undefined }));
vi.mock('@/hooks/usePayments', () => ({
  usePayments: () => ({ data: { data: h.payments, credit: h.credit }, isLoading: false, isError: false }),
  useCheckoutPayment: () => ({ mutateAsync: h.checkout, isPending: false }),
}));

const payment = (id: string, status: string, amount: string, dueDate: string) => ({
  id, items: [] as unknown[], status, amount, dueDate, description: id, currency: 'PLN', paidAt: status === 'PAID' ? dueDate : null,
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

  it('explains the amount item by item and announces credit', () => {
    h.credit = [{ id: 'c', description: 'Odwołane zajęcia w dniu 18.12.2026 (Angielski)', classDate: '2026-12-18T15:00:00Z', amount: '-70' }];
    h.payments = [{
      ...payment('Styczeń', 'PENDING', '100', '2027-01-14'),
      items: [
        { id: 'a', description: 'Angielski', classDate: '2027-01-06T15:00:00Z', amount: '150' },
        { id: 'b', description: 'Odwołane zajęcia w dniu 16.12.2026 (Angielski)', classDate: '2026-12-16T15:00:00Z', amount: '-50' },
      ],
    }];
    render(<MemoryRouter><LearnerPayments studentId="s1" returnPath="/student/payments" /></MemoryRouter>);

    expect(screen.getByText(/Do odliczenia od następnej płatności/)).toHaveTextContent(': 70,00');
    expect(screen.getByText('Odwołane zajęcia w dniu 18.12.2026 (Angielski)')).toBeInTheDocument();
    expect(screen.getByText('6.01.2027, Angielski')).toBeInTheDocument();
    expect(screen.getByText('Odwołane zajęcia w dniu 16.12.2026 (Angielski)')).toBeInTheDocument();
  });
});
