import { describe, expect, it } from 'vitest';
import { periodRange } from './period';

describe('periodRange', () => {
  it('rok szkolny zaczyna się 1 września, także wiosną następnego roku', () => {
    const start = (now: Date) => new Date(periodRange({ preset: 'school-year', from: '', to: '' }, now).from!);
    expect(start(new Date(2026, 11, 23)).toDateString()).toBe(new Date(2026, 8, 1).toDateString());
    expect(start(new Date(2027, 4, 5)).toDateString()).toBe(new Date(2026, 8, 1).toDateString());
  });

  it('obejmuje cały dzisiejszy dzień', () => {
    const now = new Date(2026, 11, 23, 10);
    expect(new Date(periodRange({ preset: '30d', from: '', to: '' }, now).to!).getTime()).toBeGreaterThan(new Date(2026, 11, 23, 23, 59).getTime());
  });

  it('własny zakres obejmuje oba dni i może być otwarty', () => {
    const r = periodRange({ preset: 'custom', from: '2026-10-01', to: '2026-10-01' });
    expect(new Date(r.from!)).toEqual(new Date(2026, 9, 1));
    expect(new Date(r.to!).getHours()).toBe(23);
    expect(periodRange({ preset: 'custom', from: '', to: '' })).toEqual({ from: undefined, to: undefined });
  });
});
