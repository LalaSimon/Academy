import { ClassStatus } from '@academy/shared';
import type { Class } from '@/hooks/useClasses';

export type ClassState = 'cancelled' | 'upcoming' | 'live' | 'unmarked' | 'done';

export const classStart = (cls: Class) => new Date(cls.scheduledAt);
export const classEnd = (cls: Class) => new Date(classStart(cls).getTime() + cls.durationMin * 60_000);

/** `Class.teacherId` bywa puste — wtedy prowadzi nauczyciel grupy. */
export const classTeacher = (cls: Class) => cls.teacher ?? cls.group?.teacher ?? null;

export const studentCount = (cls: Class) => (cls.student ? 1 : (cls.group?._count.students ?? 0));

export function fullName(person: { firstName: string | null; lastName: string | null } | null) {
  return [person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'Bez nauczyciela';
}

export function formatTime(date: Date) {
  return date.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
}

/** Stan wynika z zegara i obecności, bo statusu nikt nie musi przestawiać ręcznie. */
export function classState(cls: Class, now: Date): ClassState {
  if (cls.status === ClassStatus.CANCELLED) return 'cancelled';
  if (classStart(cls) > now) return 'upcoming';
  if (classEnd(cls) > now) return 'live';
  return cls._count.attendances === 0 && studentCount(cls) > 0 ? 'unmarked' : 'done';
}

// Groups made before the fixed list may hold a short form or another language
const LANGUAGE_ALIASES = [
  ['angielski', 'english', 'en'],
  ['niemiecki', 'german', 'de'],
  ['hiszpański', 'spanish', 'es'],
  ['francuski', 'french', 'fr'],
  ['włoski', 'italian', 'it'],
];

/** Stały kolor języka; pozostałe języki i zajęcia 1:1 dostają neutralny. */
export function languageColors(language: string | null | undefined) {
  const name = language?.trim().toLowerCase() ?? '';
  const n = LANGUAGE_ALIASES.findIndex((aliases) => aliases.includes(name)) + 1 || 6;
  return { backgroundColor: `var(--lang-${n})`, color: `var(--lang-${n}-foreground)` };
}
