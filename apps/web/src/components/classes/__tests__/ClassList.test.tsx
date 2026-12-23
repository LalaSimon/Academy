import { fireEvent, render, screen } from '@testing-library/react';
import type { Class } from '@/hooks/useClasses';
import { ClassList } from '../ClassList';

const NOW = new Date('2026-07-15T12:00:00.000Z');

function makeClass(over: Partial<Class> = {}): Class {
  return {
    id: 'c1', title: 'Angielski A1', description: null, scheduledAt: '2026-07-15T12:20:00.000Z', durationMin: 60,
    meetLink: 'https://meet.example.com/abc', status: 'SCHEDULED', cancelReason: null, createdAt: '2026-07-01T00:00:00.000Z',
    group: null, student: { id: 's1', firstName: 'Anna', lastName: 'Nowak' }, teacher: null, batchId: null, _count: { attendances: 0 },
    ...over,
  };
}

describe('ClassList', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  const show = (over: Partial<Class>, learner = false) => {
    const onOpen = vi.fn();
    render(<ClassList classes={[makeClass(over)]} onOpen={onOpen} empty="Pusto" learner={learner} />);
    return onOpen;
  };

  it('otwiera szczegóły zajęć', () => {
    const onOpen = show({});
    fireEvent.click(screen.getByRole('button', { name: 'Angielski A1' }));
    expect(onOpen).toHaveBeenCalledWith('c1');
  });

  it('pokazuje link do spotkania tuż przed zajęciami i w ich trakcie', () => {
    show({});
    expect(screen.getByRole('link', { name: 'Dołącz' })).toHaveAttribute('href', 'https://meet.example.com/abc');
  });

  it.each([
    ['długo przed zajęciami', { scheduledAt: '2026-07-15T15:00:00.000Z' }],
    ['po zajęciach', { scheduledAt: '2026-07-15T10:00:00.000Z' }],
    ['gdy zajęcia odwołano', { status: 'CANCELLED' as const }],
  ])('nie pokazuje linku %s', (_name, over) => {
    show(over);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('brak obecności widzi szkoła, ale nie uczeń', () => {
    show({ scheduledAt: '2026-07-14T10:00:00.000Z' });
    expect(screen.getByText('Bez obecności')).toBeInTheDocument();
  });
  it('uczeń nie widzi plakietki o braku obecności', () => {
    show({ scheduledAt: '2026-07-14T10:00:00.000Z' }, true);
    expect(screen.queryByText('Bez obecności')).not.toBeInTheDocument();
  });

  it('pusta lista ma komunikat', () => {
    render(<ClassList classes={[]} onOpen={vi.fn()} empty="Pusto" />);
    expect(screen.getByText('Pusto')).toBeInTheDocument();
  });
});
