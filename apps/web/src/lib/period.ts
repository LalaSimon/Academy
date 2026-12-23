import { endOfDay, startOfDay, subDays } from 'date-fns';

export type PeriodPreset = '30d' | '90d' | 'school-year' | 'custom';

export interface Period {
  preset: PeriodPreset;
  from: string;
  to: string;
}

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  'school-year': 'Rok szkolny',
  '30d': 'Ostatnie 30 dni',
  '90d': 'Ostatnie 90 dni',
  custom: 'Własny zakres',
};

export const DEFAULT_PERIOD: Period = { preset: 'school-year', from: '', to: '' };

/** Granice obejmują cały pierwszy i cały ostatni dzień czasu lokalnego. */
export function periodRange({ preset, from, to }: Period, now = new Date()): { from?: string; to?: string } {
  if (preset === 'custom') {
    return {
      from: from ? startOfDay(new Date(`${from}T00:00`)).toISOString() : undefined,
      to: to ? endOfDay(new Date(`${to}T00:00`)).toISOString() : undefined,
    };
  }
  const start =
    preset === 'school-year'
      ? new Date(now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1, 8, 1)
      : startOfDay(subDays(now, preset === '30d' ? 30 : 90));
  return { from: start.toISOString(), to: endOfDay(now).toISOString() };
}
