import type { GroupSchedule } from '@/hooks/useGroups';

export const DAY_LABELS = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
const DAY_SHORT = ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'niedz.'];

export const scheduleLabel = (schedules: GroupSchedule[]) =>
  [...schedules]
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
    .map((s) => `${DAY_SHORT[s.dayOfWeek]} ${s.startTime}`)
    .join(', ');
