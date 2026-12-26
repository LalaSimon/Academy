import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  ClassBilling,
  ClassStatus,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BillableClass,
  ExistingPayment,
  Item,
  monthEnd,
  planBilling,
  sameItems,
} from './billing.plan';

const toMinor = (d: Prisma.Decimal | null) => Math.round(Number(d ?? 0) * 100);
const toDecimal = (minor: number) => (minor / 100).toFixed(2);

const ITEM_SELECT = {
  sourceId: true,
  description: true,
  classDate: true,
  amount: true,
} as const;

/**
 * The only place where classes turn into payments. Called after every change to
 * classes or group members, and nightly, so a missed change catches up by itself.
 */
@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Serialises everything that changes one student's payments. */
  withStudentLock<T>(
    studentId: string,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${studentId}))`;
        return work(tx);
      },
      { timeout: 15_000 },
    );
  }

  @Cron('5 0 * * *')
  nightly() {
    return this.syncAll();
  }

  async syncAll(now = new Date()) {
    const students = await this.prisma.user.findMany({
      where: {
        OR: [
          { studentGroups: { some: {} } },
          { individualClasses: { some: { billing: { not: null } } } },
          { paymentItems: { some: {} } },
        ],
      },
      select: { id: true },
    });
    await this.syncStudents(
      students.map((s) => s.id),
      now,
    );
  }

  /** Students affected by the classes: enrolled ones and those already charged. */
  async syncClasses(classIds: string[]) {
    if (!classIds.length) return;
    const [classes, items] = await Promise.all([
      this.prisma.class.findMany({
        where: { id: { in: classIds } },
        select: {
          studentId: true,
          group: {
            select: {
              students: {
                where: { isActive: true },
                select: { studentId: true },
              },
            },
          },
        },
      }),
      this.prisma.paymentItem.findMany({
        where: { sourceId: { in: classIds } },
        select: { studentId: true },
      }),
    ]);
    await this.syncStudents([
      ...items.map((i) => i.studentId),
      ...classes.flatMap((c) => [
        ...(c.studentId ? [c.studentId] : []),
        ...(c.group?.students.map((s) => s.studentId) ?? []),
      ]),
    ]);
  }

  async syncGroup(groupId: string) {
    const members = await this.prisma.groupStudent.findMany({
      where: { groupId, isActive: true },
      select: { studentId: true },
    });
    await this.syncStudents(members.map((m) => m.studentId));
  }

  /** Never throws: a billing error must not undo a cancellation or enrolment. */
  async syncStudents(ids: string[], now = new Date()) {
    for (const id of new Set(ids)) {
      try {
        await this.withStudentLock(id, (tx) => this.sync(tx, id, now));
      } catch (e) {
        this.logger.error(
          `Billing failed for student ${id}, the nightly run will retry`,
          e instanceof Error ? e.stack : String(e),
        );
      }
    }
  }

  async preview(studentId: string, now = new Date()) {
    const { classes, payments } = await this.load(this.prisma, studentId, now);
    return planBilling(classes, payments, now);
  }

  private async sync(
    tx: Prisma.TransactionClient,
    studentId: string,
    now: Date,
  ) {
    // Settled before erasing; a later change must not bill or name them again
    const erased = await tx.user.count({
      where: { id: studentId, erasedAt: { not: null } },
    });
    if (erased) return;

    const { classes, payments, credit } = await this.load(tx, studentId, now);
    const plan = planBilling(classes, payments, now);

    for (const id of plan.drop) {
      await tx.paymentItem.deleteMany({ where: { paymentId: id } });
      // Keep the row if a Stripe session is open: that payment may still arrive
      const { count } = await tx.payment.deleteMany({
        where: { id, externalId: null },
      });
      if (!count)
        await tx.payment.update({
          where: { id },
          data: { status: PaymentStatus.CANCELLED, amount: 0 },
        });
    }

    for (const p of plan.save) {
      const data = {
        description: p.description,
        amount: toDecimal(p.amount),
        // Fully covered by credit
        ...(p.amount === 0 && { status: PaymentStatus.PAID, paidAt: now }),
      };
      const { id } = p.id
        ? await tx.payment.update({ where: { id: p.id }, data })
        : await tx.payment.create({
            data: {
              ...data,
              studentId,
              groupId: p.groupId,
              periodStart: p.periodStart,
              periodEnd: p.periodEnd,
              dueDate: p.dueDate,
            },
          });
      await tx.paymentItem.deleteMany({ where: { paymentId: id } });
      await tx.paymentItem.createMany({
        data: this.rows(p.items, studentId, id),
      });
    }

    if (!sameItems(credit, plan.credit)) {
      await tx.paymentItem.deleteMany({
        where: { studentId, paymentId: null },
      });
      await tx.paymentItem.createMany({
        data: this.rows(plan.credit, studentId, null),
      });
    }
  }

  private rows(items: Item[], studentId: string, paymentId: string | null) {
    return items.map((i) => ({
      ...i,
      amount: toDecimal(i.amount),
      studentId,
      paymentId,
    }));
  }

  // shortcut: reads the student's whole history, close old periods once the nightly run takes minutes
  private async load(
    db: Prisma.TransactionClient,
    studentId: string,
    now: Date,
  ) {
    const rows = await db.payment.findMany({
      where: { studentId },
      select: {
        id: true,
        status: true,
        amount: true,
        description: true,
        groupId: true,
        periodStart: true,
        dueDate: true,
        items: { select: ITEM_SELECT },
      },
      orderBy: { createdAt: 'asc' },
    });
    const creditRows = await db.paymentItem.findMany({
      where: { studentId, paymentId: null },
      select: ITEM_SELECT,
    });
    const toItem = (i: (typeof creditRows)[number]): Item => ({
      ...i,
      amount: toMinor(i.amount),
    });
    const payments: ExistingPayment[] = rows.map((p) => ({
      ...p,
      amount: toMinor(p.amount),
      items: p.items.map(toItem),
    }));

    const known = payments.flatMap((p) => p.items.map((i) => i.sourceId));
    const found = await db.class.findMany({
      where: {
        billing: { not: null },
        OR: [
          { id: { in: known } },
          { studentId },
          {
            group: { students: { some: { studentId, isActive: true } } },
            OR: [
              { billing: ClassBilling.SINGLE },
              { scheduledAt: { lte: monthEnd(now) } },
            ],
          },
        ],
      },
      select: {
        id: true,
        title: true,
        scheduledAt: true,
        pricePerClass: true,
        status: true,
        billing: true,
        studentId: true,
        group: {
          select: {
            id: true,
            name: true,
            students: {
              where: { studentId, isActive: true },
              select: { billFrom: true },
            },
          },
        },
      },
    });
    const classes: BillableClass[] = found
      // A 1:1 class reassigned to someone else no longer belongs to this student
      .filter((c) => !c.studentId || c.studentId === studentId)
      .map((c) => ({
        id: c.id,
        title: c.title,
        scheduledAt: c.scheduledAt,
        price: toMinor(c.pricePerClass),
        cancelled: c.status === ClassStatus.CANCELLED,
        billing: c.billing!,
        group: c.group && { id: c.group.id, name: c.group.name },
        billFrom: c.studentId
          ? new Date(0)
          : (c.group?.students[0]?.billFrom ?? null),
      }));
    return { classes, payments, credit: creditRows.map(toItem) };
  }
}
