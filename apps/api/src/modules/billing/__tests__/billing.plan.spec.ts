import {
  BillableClass,
  BillingPlan,
  ExistingPayment,
  planBilling,
} from '../billing.plan';

const NOW = new Date(2027, 0, 1, 0, 5);
const PRICE = 5000;
const GROUP = { id: 'g1', name: 'Angielski' };

const cls = (
  day: number,
  over: Partial<BillableClass> = {},
): BillableClass => ({
  id: `c${day}`,
  title: 'Angielski',
  scheduledAt: new Date(2027, 0, day, 16),
  price: PRICE,
  cancelled: false,
  billing: 'MONTHLY',
  group: GROUP,
  billFrom: new Date(2026, 8, 1),
  ...over,
});
const JANUARY = [6, 13, 20, 27].map((d) => cls(d));

/** Database state after the plan is applied. */
let seq = 0;
function apply(before: ExistingPayment[], plan: BillingPlan) {
  const saved = new Map(plan.save.filter((p) => p.id).map((p) => [p.id, p]));
  return [
    ...before
      .filter((p) => !plan.drop.includes(p.id))
      .map((p) => ({ ...p, ...saved.get(p.id) })),
    ...plan.save
      .filter((p) => !p.id)
      .map((p) => ({ ...p, id: `p${++seq}`, status: 'PENDING' as const })),
  ].map((p) => ({
    ...p,
    status: p.amount === 0 ? 'PAID' : p.status,
  })) as ExistingPayment[];
}
const run = (
  classes: BillableClass[],
  before: ExistingPayment[] = [],
  now = NOW,
) => {
  const plan = planBilling(classes, before, now);
  const payments = apply(before, plan);
  // Every scenario: a second run is a no-op and the amount equals the items
  const again = planBilling(classes, payments, now);
  expect(again.save).toEqual([]);
  expect(again.drop).toEqual([]);
  expect(again.credit).toEqual(plan.credit);
  for (const p of payments.filter((x) => x.items.length))
    expect(p.amount).toBe(p.items.reduce((t, i) => t + i.amount, 0));
  return {
    plan,
    payments,
    credit: plan.credit.reduce((t, i) => t - i.amount, 0),
  };
};
const pay = (payments: ExistingPayment[]) =>
  payments.map((p) => ({ ...p, status: 'PAID' as const }));
const cancel = (...days: number[]) =>
  JANUARY.map((c) => ({ ...c, cancelled: days.some((d) => c.id === `c${d}`) }));

describe('planBilling', () => {
  it('issues one payment for all group classes on the 1st', () => {
    const { payments } = run(JANUARY);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      amount: 4 * PRICE,
      description: 'Angielski — styczeń 2027 (zajęcia: 4)',
      dueDate: new Date(2027, 0, 14, 23, 59, 59, 999),
    });
  });

  it('skips later months and classes without a price', () => {
    const february = cls(1, { scheduledAt: new Date(2027, 1, 3, 16) });
    expect(run([february, cls(6, { price: 0 })]).payments).toEqual([]);
  });

  it('charges a mid-month enrolment only from that day', () => {
    const now = new Date(2027, 0, 18, 12);
    const joined = JANUARY.map((c) => ({ ...c, billFrom: now }));
    const { payments } = run(joined, [], now);
    expect(payments[0].amount).toBe(2 * PRICE);
    // The 14th has passed, so a week from enrolment
    expect(payments[0].dueDate).toEqual(new Date(2027, 0, 25, 23, 59, 59, 999));
  });

  it('adds classes created after the 1st to the unpaid payment', () => {
    const first = run(JANUARY.slice(0, 3));
    const { payments } = run(JANUARY, first.payments);
    expect(payments).toHaveLength(1);
    expect(payments[0].amount).toBe(4 * PRICE);
    expect(payments[0].description).toContain('(zajęcia: 4)');
  });

  it('bills classes added after payment as a separate supplement', () => {
    const paid = pay(run(JANUARY.slice(0, 3)).payments);
    const { payments } = run(JANUARY, paid);
    expect(payments[0]).toEqual(paid[0]);
    expect(payments[1]).toMatchObject({
      amount: PRICE,
      description: 'Angielski — styczeń 2027, dopłata (zajęcia: 1)',
    });
  });

  it('does not raise the amount right before the due date, once reminded', () => {
    const first = run(JANUARY.slice(0, 3));
    const { payments } = run(JANUARY, first.payments, new Date(2027, 0, 13));
    expect(payments.map((p) => p.amount)).toEqual([3 * PRICE, PRICE]);
  });

  it('lowers the amount when unpaid classes are cancelled', () => {
    const { payments, credit } = run(cancel(13), run(JANUARY).payments);
    expect(payments[0].amount).toBe(3 * PRICE);
    expect(credit).toBe(0);
  });

  it('removes the payment when every class is cancelled', () => {
    const before = run(JANUARY).payments;
    expect(run(cancel(6, 13, 20, 27), before).payments).toEqual([]);
  });

  it('turns cancelled paid classes into credit for the next payment', () => {
    const paid = pay(run(JANUARY).payments);
    const waiting = run(cancel(13), paid);
    expect(waiting.payments).toEqual(paid);
    expect(waiting.credit).toBe(PRICE);

    const february = [3, 10].map((d) =>
      cls(d, { id: `f${d}`, scheduledAt: new Date(2027, 1, d, 16) }),
    );
    const { payments, credit } = run(
      [...cancel(13), ...february],
      paid,
      new Date(2027, 1, 1, 0, 5),
    );
    expect(payments[1].amount).toBe(PRICE);
    expect(credit).toBe(0);
  });

  it('settles a payment smaller than the credit and keeps the rest', () => {
    const paid = pay(run(JANUARY).payments);
    const single = cls(29, { billing: 'SINGLE', group: null });
    const { payments, credit } = run([...cancel(6, 13), single], paid);
    expect(payments[1]).toMatchObject({ amount: 0, status: 'PAID' });
    expect(credit).toBe(PRICE);
  });

  it('takes the credit back when a cancelled class is restored', () => {
    const paid = pay(run(JANUARY).payments);
    run(cancel(13), paid);
    const { payments, credit } = run(JANUARY, paid);
    expect(payments).toEqual(paid);
    expect(credit).toBe(0);
  });

  it('keeps past classes and drops future ones after leaving the group', () => {
    const now = new Date(2027, 0, 15);
    const left = JANUARY.map((c) => ({ ...c, billFrom: null }));
    const open = run(JANUARY).payments;
    expect(run(left, open, now).payments[0].amount).toBe(2 * PRICE);
    expect(run(left, pay(open), now).credit).toBe(2 * PRICE);
  });

  it('credits paid classes that were deleted', () => {
    const paid = pay(run(JANUARY).payments);
    expect(run(JANUARY.slice(1), paid).credit).toBe(PRICE);
  });

  it('bills single classes at once, due in a week', () => {
    const later = new Date(2027, 2, 5, 15);
    const { payments } = run([
      cls(5, {
        billing: 'SINGLE',
        group: null,
        title: 'Konwersacje',
        scheduledAt: later,
      }),
    ]);
    expect(payments[0]).toMatchObject({
      amount: PRICE,
      description: 'Konwersacje — 5 marca 2027',
      dueDate: new Date(2027, 0, 8, 23, 59, 59, 999),
    });
  });

  it('never reissues a cancelled payment', () => {
    const cancelled = run(JANUARY).payments.map((p) => ({
      ...p,
      status: 'CANCELLED' as const,
    }));
    expect(run(JANUARY, cancelled).payments).toEqual(cancelled);
  });

  it('returns credit used in a cancelled payment', () => {
    const paid = pay(run(JANUARY).payments);
    const single = cls(29, { billing: 'SINGLE', group: null, price: 8000 });
    const used = run([...cancel(13), single], paid).payments;
    expect(used[1].amount).toBe(3000);
    used[1].status = 'CANCELLED';
    expect(run([...cancel(13), single], used).credit).toBe(PRICE);
  });

  it('stops using credit that was paid out', () => {
    const paid = pay(run(JANUARY).payments);
    const { plan } = run(cancel(13), paid);
    const payout: ExistingPayment = {
      ...paid[0],
      id: 'payout',
      status: 'REFUNDED',
      amount: -PRICE,
      items: plan.credit,
    };
    expect(run(cancel(13), [...paid, payout]).credit).toBe(0);
  });

  it('carries over a card payment that differs from the charged amount', () => {
    const [p] = pay(run(JANUARY).payments);
    const extra = {
      sourceId: 'stripe:cs_1',
      description: 'Difference',
      classDate: null,
    };
    const paidMore = {
      ...p,
      amount: 25000,
      items: [...p.items, { ...extra, amount: 5000 }],
    };
    expect(run(JANUARY, [paidMore]).credit).toBe(5000);
    const paidLess = {
      ...p,
      amount: 15000,
      items: [...p.items, { ...extra, amount: -5000 }],
    };
    expect(run(JANUARY, [paidLess]).payments[1].amount).toBe(5000);
  });

  it('leaves payments without items untouched', () => {
    const manual: ExistingPayment = {
      id: 'm',
      status: 'PENDING',
      amount: 999,
      description: 'Textbook',
      groupId: null,
      periodStart: null,
      dueDate: NOW,
      items: [],
    };
    const paid = pay(run(JANUARY).payments);
    const { payments, credit } = run(cancel(13), [manual, ...paid]);
    expect(payments[0]).toEqual(manual);
    expect(credit).toBe(PRICE);
  });

  it('says why credit was given', () => {
    const paid = pay(run(JANUARY).payments);
    const now = new Date(2027, 0, 2);
    const reason = (classes: BillableClass[]) =>
      run(classes, paid, now).plan.credit[0].description;
    const change = (over: Partial<BillableClass>) => [
      { ...JANUARY[0], ...over },
      ...JANUARY.slice(1),
    ];
    const cancelled = 'Odwołane zajęcia w dniu 6.01.2027 (Angielski)';
    expect(reason(change({ cancelled: true }))).toBe(cancelled);
    expect(reason(JANUARY.slice(1))).toBe(cancelled);
    expect(reason(change({ billFrom: null }))).toBe(
      'Wypisanie z grupy, zajęcia w dniu 6.01.2027 (Angielski)',
    );
    expect(reason(change({ price: 3000 }))).toBe(
      'Obniżona cena zajęć w dniu 6.01.2027 (Angielski)',
    );
  });
});
