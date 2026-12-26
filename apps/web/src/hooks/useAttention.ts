import { endOfDay, startOfDay, subDays } from 'date-fns';
import { PaymentStatus } from '@academy/shared';
import { classState } from '@/lib/classes';
import { useClasses } from './useClasses';
import { useNow } from './useNow';
import { usePayments } from './usePayments';
import { useUsers } from './useUsers';

const LOOKBACK_DAYS = 14;

/** Dzisiejsze zajęcia i sprawy czekające na admina: ekran „Dziś” i licznik w menu. */
export function useAttention() {
  const now = useNow();
  const day = startOfDay(now);

  const today = useClasses({ from: day.toISOString(), to: endOfDay(now).toISOString(), limit: 200 });
  // shortcut: 200 zajęć na 14 dni; większa szkoła potrzebuje filtra „niezaznaczone” w API
  const recent = useClasses({
    from: subDays(day, LOOKBACK_DAYS).toISOString(),
    to: new Date(day.getTime() - 1).toISOString(),
    limit: 200,
  });
  const overdue = usePayments({ status: PaymentStatus.OVERDUE, limit: 100 });
  const waiting = useUsers({ unassigned: true, limit: 100 });

  const classes = [...(recent.data?.data ?? []), ...(today.data?.data ?? [])];
  const unmarked = classes.filter((c) => classState(c, now) === 'unmarked').reverse();

  return {
    now,
    classes,
    todayClasses: today.data?.data ?? [],
    unmarked,
    overdue: [...(overdue.data?.data ?? [])].reverse(),
    waiting: waiting.data?.data ?? [],
    count: unmarked.length + (overdue.data?.total ?? 0) + (waiting.data?.total ?? 0),
    isLoadingToday: today.isLoading,
    isLoading: today.isLoading || recent.isLoading || overdue.isLoading || waiting.isLoading,
    isError: today.isError || recent.isError || overdue.isError || waiting.isError,
    refetch: () => Promise.all([today.refetch(), recent.refetch(), overdue.refetch(), waiting.refetch()]),
  };
}
