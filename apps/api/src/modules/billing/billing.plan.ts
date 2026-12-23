import {
  MIN_DAYS_TO_PAY,
  PAYMENT_DUE_DAY,
  PAYMENT_REMINDER_DAYS,
} from '@academy/shared';
import { ClassBilling, PaymentStatus } from '@prisma/client';

/** Amounts are in grosze so sums never drift on fractions. */
export interface Item {
  sourceId: string;
  description: string;
  classDate: Date | null;
  amount: number;
}

export interface BillableClass {
  id: string;
  title: string;
  scheduledAt: Date;
  price: number;
  cancelled: boolean;
  billing: ClassBilling;
  group: { id: string; name: string } | null;
  /** When charging this student starts; null = does not attend this class. */
  billFrom: Date | null;
}

export interface ExistingPayment {
  id: string;
  status: PaymentStatus;
  amount: number;
  description: string;
  groupId: string | null;
  periodStart: Date | null;
  dueDate: Date;
  items: Item[];
}

export interface PlannedPayment {
  /** Missing = a new payment. */
  id?: string;
  description: string;
  groupId: string | null;
  periodStart: Date | null;
  periodEnd: Date | null;
  dueDate: Date;
  items: Item[];
  amount: number;
}

export interface BillingPlan {
  /** New and changed ones only. */
  save: PlannedPayment[];
  /** Open payments with nothing left to pay for. */
  drop: string[];
  /** Overpayment waiting for the next payment. */
  credit: Item[];
}

const DAY = 24 * 60 * 60 * 1000;
const FREEZE_BEFORE_DUE = PAYMENT_REMINDER_DAYS * DAY;

const sum = (items: Item[]) => items.reduce((t, i) => t + i.amount, 0);
const isOpen = (p: ExistingPayment) =>
  p.status === PaymentStatus.PENDING || p.status === PaymentStatus.OVERDUE;
const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const monthEnd = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
const endOfDay = (y: number, m: number, d: number) =>
  new Date(y, m, d, 23, 59, 59, 999);

/**
 * Compares the calendar with one student's items and returns what to change.
 * Running it again on its own result changes nothing.
 *
 * Settled payments are never touched: any difference goes to the next one.
 */
export function planBilling(
  classes: BillableClass[],
  payments: ExistingPayment[],
  now: Date,
): BillingPlan {
  // No items = entered by hand or older than this billing, so not ours
  const ours = payments.filter((p) => p.items.length > 0);
  const open = ours.filter(isOpen);

  // 1. What is already settled
  const settled = new Map<string, Item>();
  const closed = new Set<string>();
  for (const p of ours.filter((x) => !isOpen(x))) {
    // A negative payment is a paid-out credit and counts like a paid one
    const counts = p.status === PaymentStatus.PAID || p.amount < 0;
    for (const item of p.items) {
      if (counts) {
        const previous = settled.get(item.sourceId);
        settled.set(item.sourceId, {
          // The charge names the class, a credit only says why it was given
          ...(item.amount > 0 ? item : (previous ?? item)),
          amount: (previous?.amount ?? 0) + item.amount,
        });
      } else if (item.amount > 0) {
        // Cancelled or refunded by an admin, so never charge it again.
        // Credit used there is left out of the sum, so the student gets it back.
        closed.add(item.sourceId);
      }
    }
  }

  const openOf = new Map<string, ExistingPayment>();
  for (const p of open)
    for (const i of p.items) if (i.amount > 0) openOf.set(i.sourceId, p);

  // 2. What should be charged versus what is
  const byId = new Map(classes.map((c) => [c.id, c]));
  const charges: { item: Item; cls?: BillableClass }[] = [];
  const credits: Item[] = [];
  for (const id of new Set([...byId.keys(), ...settled.keys()])) {
    if (closed.has(id)) continue;
    const cls = byId.get(id);
    const before = settled.get(id);
    const paid = before?.amount ?? 0;

    // A monthly payment appears only once that month has started
    if (
      cls?.billing === ClassBilling.MONTHLY &&
      cls.scheduledAt > monthEnd(now) &&
      !paid
    )
      continue;

    const attends =
      !!cls &&
      // Classes that took place stay charged even if the student leaves later
      ((cls.scheduledAt <= now && (paid > 0 || openOf.has(id))) ||
        (!!cls.billFrom && cls.scheduledAt >= cls.billFrom));
    const target = cls && attends && !cls.cancelled ? cls.price : 0;
    const delta = target - paid;
    if (delta === 0) continue;

    const item: Item = {
      sourceId: id,
      description: cls?.title ?? before!.description,
      classDate: cls?.scheduledAt ?? before!.classDate,
      amount: delta,
    };
    if (delta > 0) charges.push({ item, cls });
    else
      credits.push({
        ...item,
        description: creditReason(item, cls, attends),
      });
  }

  // 3. Which payment each charge goes to
  const drafts: PlannedPayment[] = open.map((p) => ({
    id: p.id,
    description: p.description,
    groupId: p.groupId,
    periodStart: p.periodStart,
    periodEnd: null,
    dueDate: p.dueDate,
    items: [],
    amount: 0,
  }));
  const canGrow = new Set(
    open
      .filter(
        (p) =>
          p.status === PaymentStatus.PENDING &&
          p.dueDate.getTime() - now.getTime() > FREEZE_BEFORE_DUE,
      )
      .map((p) => p.id),
  );
  charges.sort((a, b) => +(a.item.classDate ?? 0) - +(b.item.classDate ?? 0));
  for (const { item, cls } of charges) {
    const current = openOf.get(item.sourceId);
    let draft = current && drafts.find((d) => d.id === current.id);
    const monthly = cls?.billing === ClassBilling.MONTHLY && !!cls.group;
    const period = monthly ? monthStart(cls.scheduledAt) : null;
    if (!draft && period) {
      draft = drafts.find(
        (d) =>
          d.groupId === cls!.group!.id &&
          d.periodStart?.getTime() === period.getTime() &&
          (!d.id || canGrow.has(d.id)),
      );
    }
    if (!draft) {
      draft = newPayment(item, period, cls, payments, now);
      drafts.push(draft);
    }
    draft.items.push(item);
  }

  // 4. Credit lowers payments, earliest due date first
  drafts.sort((a, b) => +a.dueDate - +b.dueDate);
  for (const d of drafts) {
    let left = sum(d.items);
    while (left > 0 && credits.length > 0) {
      const used = Math.min(left, -credits[0].amount);
      d.items.push({ ...credits[0], amount: -used });
      credits[0] = { ...credits[0], amount: credits[0].amount + used };
      if (credits[0].amount === 0) credits.shift();
      left -= used;
    }
    d.amount = left;
  }

  const before = new Map(open.map((p) => [p.id, p]));
  const filled = drafts.filter((d) => d.items.length > 0);
  return {
    save: filled
      .filter((d) => !d.id || !sameItems(d.items, before.get(d.id)!.items))
      .map((d) => ({ ...d, description: withCount(d) })),
    drop: drafts.filter((d) => d.id && !d.items.length).map((d) => d.id!),
    credit: credits,
  };
}

/** Shown to parents, so it says what happened rather than just "credit". */
function creditReason(
  item: Item,
  cls: BillableClass | undefined,
  attends: boolean,
): string {
  // No class date: a card payment difference, already described
  if (!item.classDate) return item.description;
  const day = item.classDate.toLocaleDateString('pl-PL');
  const reason =
    !cls || cls.cancelled
      ? 'Odwołane zajęcia'
      : attends
        ? 'Obniżona cena zajęć'
        : 'Wypisanie z grupy, zajęcia';
  return `${reason} w dniu ${day} (${item.description})`;
}

function newPayment(
  item: Item,
  period: Date | null,
  cls: BillableClass | undefined,
  payments: ExistingPayment[],
  now: Date,
): PlannedPayment {
  const soonest = endOfDay(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + MIN_DAYS_TO_PAY,
  );
  const base = { items: [], amount: 0 };
  if (!period || !cls?.group) {
    const day = item.classDate?.toLocaleDateString('pl-PL', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return {
      ...base,
      description: day ? `${item.description} — ${day}` : item.description,
      groupId: cls?.group?.id ?? null,
      periodStart: null,
      periodEnd: null,
      dueDate: soonest,
    };
  }
  const usual = endOfDay(
    period.getFullYear(),
    period.getMonth(),
    PAYMENT_DUE_DAY,
  );
  const month = period.toLocaleString('pl-PL', {
    month: 'long',
    year: 'numeric',
  });
  const extra = payments.some(
    (p) =>
      p.groupId === cls.group!.id &&
      p.periodStart?.getTime() === period.getTime(),
  );
  return {
    ...base,
    description: `${cls.group.name} — ${month}${extra ? ', dopłata' : ''} (zajęcia: 0)`,
    groupId: cls.group.id,
    periodStart: period,
    periodEnd: monthEnd(period),
    dueDate: usual > soonest ? usual : soonest,
  };
}

const withCount = (d: PlannedPayment) =>
  d.description.replace(
    /\(zajęcia: \d+\)$/,
    `(zajęcia: ${d.items.filter((i) => i.amount > 0).length})`,
  );

export function sameItems(a: Item[], b: Item[]): boolean {
  const key = (items: Item[]) =>
    items
      .map((i) =>
        [i.sourceId, i.amount, i.description, i.classDate?.getTime()].join('|'),
      )
      .sort()
      .join('\n');
  return key(a) === key(b);
}
