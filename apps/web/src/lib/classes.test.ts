import { describe, expect, it } from 'vitest';
import type { Class } from '@/hooks/useClasses';
import { classState, languageColors } from './classes';

const now = new Date('2026-12-23T16:24:00');

function cls(over: Partial<Class>): Class {
  return {
    id: 'c1', title: 'A1', description: null, scheduledAt: '2026-12-23T14:30:00', durationMin: 60,
    meetLink: null, status: 'SCHEDULED', cancelReason: null, createdAt: '', student: null, teacher: null, batchId: null,
    group: { id: 'g1', name: 'A1', language: null, level: null, teacher: { id: 't', firstName: 'A', lastName: 'B' }, _count: { students: 4 } },
    _count: { attendances: 0 },
    ...over,
  };
}

describe('classState', () => {
  it.each([
    ['unmarked', {}],
    ['done', { _count: { attendances: 4 } }],
    ['live', { scheduledAt: '2026-12-23T16:00:00' }],
    ['upcoming', { scheduledAt: '2026-12-23T17:30:00' }],
    ['cancelled', { status: 'CANCELLED' }],
    // Zajęcia 1:1 nie mają grupy, ale też wymagają obecności
    ['unmarked', { group: null, student: { id: 's', firstName: 'J', lastName: 'T' } }],
    // Bez uczniów nie ma kogo zaznaczyć, więc nie wołamy o reakcję
    ['done', { group: { ...cls({}).group!, _count: { students: 0 } } }],
  ] as [string, Partial<Class>][])('%s', (expected, over) => {
    expect(classState(cls(over), now)).toBe(expected);
  });
});

it('język ma ten sam kolor niezależnie od zapisu', () => {
  expect(languageColors('ENGLISH').color).toBe('var(--lang-1-foreground)');
  expect(languageColors(null).color).toBe('var(--lang-6-foreground)');
});
