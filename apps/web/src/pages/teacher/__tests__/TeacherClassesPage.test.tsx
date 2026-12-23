import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { TeacherClassesPage } from '../TeacherClassesPage';
import type { Class } from '@/hooks/useClasses';

const h = vi.hoisted(() => ({ state: { classes: [] as { scheduledAt: string }[] } }));

// Zachowuje się jak API: zwraca zajęcia z podanego zakresu dat
vi.mock('@/hooks/useClasses', () => ({
  useClasses: ({ from, to }: { from: string; to?: string }) => ({
    data: { data: h.state.classes.filter((c) => c.scheduledAt >= from && (!to || c.scheduledAt <= to)) },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('@/components/classes/ClassPanel', () => ({
  ClassPanel: ({ cls, manage }: { cls: Class; manage?: boolean }) => <div data-testid="panel">{cls.title}, zarządzanie: {String(manage)}</div>,
}));

// ── Fixtures ───────────────────────────────────────────────────────────────

const NOW = new Date('2026-07-15T12:00:00.000Z');

function makeClass(over: Partial<Class> = {}): Class {
  return {
    id: 'c1',
    title: 'Angielski A1',
    description: null,
    scheduledAt: '2026-07-20T10:00:00.000Z',
    durationMin: 60,
    meetLink: null,
    status: 'SCHEDULED',
    cancelReason: null,
    createdAt: '2026-07-01T00:00:00.000Z',
    group: null,
    student: { id: 's1', firstName: 'Anna', lastName: 'Nowak' },
    teacher: null,
    batchId: null,
    _count: { attendances: 0 },
    ...over,
  };
}

describe('TeacherClassesPage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    window.history.replaceState({}, '', '/teacher/classes');
    h.state.classes = [
      makeClass({ id: 'past', title: 'Minione bez obecności', scheduledAt: '2026-07-10T10:00:00.000Z' }),
      makeClass({ id: 'marked', title: 'Minione z obecnością', scheduledAt: '2026-07-11T10:00:00.000Z', _count: { attendances: 1 } }),
      makeClass({ id: 'live', title: 'Trwające', scheduledAt: '2026-07-15T11:30:00.000Z' }),
      makeClass({ id: 'future', title: 'Przyszłe', scheduledAt: '2026-07-20T10:00:00.000Z' }),
      makeClass({ id: 'done', title: 'Zakończone w przyszłości', scheduledAt: '2026-07-25T10:00:00.000Z', status: 'COMPLETED' }),
    ];
  });
  afterEach(() => vi.useRealTimers());

  const titles = () => screen.getAllByRole('button').map((b) => b.textContent);
  const open = (tab: RegExp) => fireEvent.click(screen.getByRole('link', { name: tab }));

  it('„Nadchodzące” to trwające i przyszłe, bez zakończonych', () => {
    render(<TeacherClassesPage />, { wrapper: BrowserRouter });
    expect(titles()).toEqual(['Trwające', 'Przyszłe']);
  });

  it('„Do uzupełnienia” to minione bez obecności', () => {
    render(<TeacherClassesPage />, { wrapper: BrowserRouter });
    open(/Do uzupełnienia/);
    expect(titles()).toEqual(['Minione bez obecności']);
  });

  it('„Minione” zaczyna od najnowszych', () => {
    render(<TeacherClassesPage />, { wrapper: BrowserRouter });
    open(/Minione/);
    expect(titles()).toEqual(['Zakończone w przyszłości', 'Minione z obecnością', 'Minione bez obecności']);
  });

  it('klik otwiera panel bez opcji zarządzania', () => {
    render(<TeacherClassesPage />, { wrapper: BrowserRouter });
    fireEvent.click(screen.getByRole('button', { name: 'Przyszłe' }));
    expect(screen.getByTestId('panel')).toHaveTextContent('Przyszłe, zarządzanie: false');
  });

  it('informuje o braku nadchodzących zajęć', () => {
    h.state.classes = [];
    render(<TeacherClassesPage />, { wrapper: BrowserRouter });
    expect(screen.getByText('Brak nadchodzących zajęć.')).toBeInTheDocument();
  });
});
