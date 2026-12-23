import { fireEvent, render, screen, within } from '@testing-library/react';
import { AttendanceForm } from '../AttendanceForm';

const h = vi.hoisted(() => ({ mutate: vi.fn() }));

vi.mock('@/hooks/useAttendance', () => ({
  useClassAttendance: () => ({
    data: [
      { id: null, status: null, student: { id: 's1', firstName: 'Jan', lastName: 'Testowy' } },
      { id: null, status: null, student: { id: 's2', firstName: 'Ewa', lastName: 'Szkic' } },
      { id: 'a3', status: 'ABSENT', student: { id: 's3', firstName: 'Ola', lastName: 'Próbna' } },
    ],
  }),
  useBulkUpdateAttendance: () => ({ mutate: h.mutate, isPending: false }),
}));

const mark = (name: string, status: string) =>
  fireEvent.click(within(screen.getByRole('group', { name })).getByRole('button', { name: status }));
const saveButton = () => screen.getByRole('button', { name: 'Zapisz obecność' });

describe('AttendanceForm', () => {
  beforeEach(() => h.mutate.mockClear());

  it('nie traktuje niezaznaczonych jako nieobecnych', () => {
    render(<AttendanceForm classId="c1" />);
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
    expect(saveButton()).toBeDisabled();
  });

  it('zapisuje tylko zmiany i uprzedza o powiadomieniu', () => {
    render(<AttendanceForm classId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Pozostali obecni' }));
    mark('Jan Testowy', 'Nieobecny');
    expect(screen.getByText(/powiadomienie o nieobecności: Jan Testowy\./)).toBeInTheDocument();
    fireEvent.click(saveButton());
    expect(h.mutate.mock.calls[0][0]).toEqual({
      classId: 'c1',
      items: [
        { studentId: 's1', status: 'ABSENT' },
        { studentId: 's2', status: 'PRESENT' },
      ],
    });
  });
});
