import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreatePaymentDto,
  CreateBulkPaymentsDto,
} from './dto/create-payment.dto';
import {
  UpdatePaymentDto,
  UpdatePaymentStatusDto,
} from './dto/update-payment.dto';
import { QueryPaymentsDto } from './dto/query-payments.dto';
import { QueryStatsDto } from './dto/query-stats.dto';
import { PaymentStatus, Prisma } from '@prisma/client';
import { BillingService } from '../billing/billing.service';
import { NotificationsService } from '../notifications/notifications.service';
import Stripe from 'stripe';

const ITEMS = {
  select: { id: true, description: true, classDate: true, amount: true },
  orderBy: { classDate: 'asc' as const },
};

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe: Stripe;
  private readonly webhookSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly billing: BillingService,
    config: ConfigService,
  ) {
    // `getOrThrow`, nie `?? ''` — pusty sekret webhooka nie odrzucałby żądań,
    // tylko weryfikował podpis kluczem pustym, który każdy może odtworzyć.
    // Brak konfiguracji ma zatrzymać start aplikacji, a nie po cichu wyłączyć
    // weryfikację (ten sam wzorzec co JWT_SECRET w AuthService).
    this.stripe = new Stripe(config.getOrThrow<string>('STRIPE_SECRET_KEY'), {
      apiVersion: '2026-12-16.endive',
    });
    this.webhookSecret = config.getOrThrow<string>('STRIPE_WEBHOOK_SECRET');
  }

  async findAll(query: QueryPaymentsDto) {
    const {
      studentId,
      groupId,
      search,
      status,
      from,
      to,
      page = 1,
      limit = 20,
    } = query;

    const where: Record<string, unknown> = {};

    if (studentId) where.studentId = studentId;
    if (status) where.status = status;

    if (from || to) {
      where.dueDate = {};
      if (from) (where.dueDate as Record<string, unknown>).gte = new Date(from);
      if (to) (where.dueDate as Record<string, unknown>).lte = new Date(to);
    }

    if (groupId) {
      where.student = {
        studentGroups: { some: { groupId, isActive: true } },
      };
    }

    if (search) {
      // Każde słowo osobno, żeby działało „imię nazwisko”
      where.AND = search
        .trim()
        .split(/\s+/)
        .map((word) => {
          const match = { contains: word, mode: 'insensitive' as const };
          return {
            OR: [
              { description: match },
              { student: { firstName: match } },
              { student: { lastName: match } },
            ],
          };
        });
    }

    const [data, total, credit] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: {
          student: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          items: ITEMS,
        },
        orderBy: { dueDate: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
      studentId
        ? this.prisma.paymentItem.findMany({
            where: { studentId, paymentId: null },
            ...ITEMS,
          })
        : [],
    ]);

    // `credit`: what lowers this student's next payment, and why
    return {
      data,
      total,
      page,
      limit,
      credit,
    };
  }

  async getStats(query: QueryStatsDto) {
    const where: Record<string, unknown> = {};
    if (query.studentId) where.studentId = query.studentId;
    if (query.from || query.to) {
      where.dueDate = {};
      if (query.from)
        (where.dueDate as Record<string, unknown>).gte = new Date(query.from);
      if (query.to)
        (where.dueDate as Record<string, unknown>).lte = new Date(query.to);
    }

    const payments = await this.prisma.payment.findMany({
      where,
      select: { status: true, amount: true },
    });

    const summary = payments.reduce(
      (acc, p) => {
        acc.total++;
        acc.totalAmount += Number(p.amount);
        if (p.status === PaymentStatus.PAID) {
          acc.paid++;
          acc.paidAmount += Number(p.amount);
        }
        if (p.status === PaymentStatus.PENDING) {
          acc.pending++;
          acc.pendingAmount += Number(p.amount);
        }
        if (p.status === PaymentStatus.OVERDUE) {
          acc.overdue++;
          acc.overdueAmount += Number(p.amount);
        }
        return acc;
      },
      {
        total: 0,
        paid: 0,
        pending: 0,
        overdue: 0,
        totalAmount: 0,
        paidAmount: 0,
        pendingAmount: 0,
        overdueAmount: 0,
      },
    );

    return summary;
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        student: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        items: ITEMS,
      },
    });
    if (!payment) throw new NotFoundException(`Payment ${id} not found`);
    return payment;
  }

  async create(dto: CreatePaymentDto) {
    const student = await this.prisma.user.findUnique({
      where: { id: dto.studentId },
    });
    if (!student)
      throw new NotFoundException(`Student ${dto.studentId} not found`);

    return this.prisma.payment.create({
      data: {
        studentId: dto.studentId,
        amount: dto.amount,
        currency: dto.currency ?? 'PLN',
        description: dto.description,
        dueDate: new Date(dto.dueDate),
        periodStart: dto.periodStart ? new Date(dto.periodStart) : undefined,
        periodEnd: dto.periodEnd ? new Date(dto.periodEnd) : undefined,
      },
      include: {
        student: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });
  }

  async createBulk(dto: CreateBulkPaymentsDto) {
    const group = await this.prisma.group.findUnique({
      where: { id: dto.groupId },
      include: {
        students: { where: { isActive: true }, select: { studentId: true } },
      },
    });
    if (!group) throw new NotFoundException(`Group ${dto.groupId} not found`);
    if (group.students.length === 0)
      throw new BadRequestException('Group has no active students');

    const payments = await this.prisma.$transaction(
      group.students.map((gs) =>
        this.prisma.payment.create({
          data: {
            studentId: gs.studentId,
            amount: dto.amount,
            currency: dto.currency ?? 'PLN',
            description: dto.description,
            dueDate: new Date(dto.dueDate),
            periodStart: dto.periodStart
              ? new Date(dto.periodStart)
              : undefined,
            periodEnd: dto.periodEnd ? new Date(dto.periodEnd) : undefined,
          },
        }),
      ),
    );

    return payments;
  }

  async updateStatus(id: string, dto: UpdatePaymentStatusDto) {
    const { studentId } = await this.findOne(id);
    const status = dto.status;
    const payment = await this.billing.withStudentLock(studentId, (tx) =>
      tx.payment.update({
        where: { id },
        data: {
          status,
          // Back to unpaid: a stale date would still read as paid
          ...(status === PaymentStatus.PAID && { paidAt: new Date() }),
          ...((status === PaymentStatus.PENDING ||
            status === PaymentStatus.OVERDUE) && {
            paidAt: null,
          }),
        },
        include: {
          student: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      }),
    );
    await this.billing.syncStudents([studentId]);

    if (dto.status === PaymentStatus.PAID) {
      await this.notifications.notifyPaymentConfirmation(payment.studentId, {
        amount: payment.amount.toString(),
        currency: payment.currency,
        description: payment.description,
      });
    }

    return payment;
  }

  async update(id: string, dto: UpdatePaymentDto) {
    await this.findOne(id);
    return this.prisma.payment.update({
      where: { id },
      data: {
        ...(dto.description && { description: dto.description }),
        ...(dto.dueDate && { dueDate: new Date(dto.dueDate) }),
        ...(dto.periodStart && { periodStart: new Date(dto.periodStart) }),
        ...(dto.periodEnd && { periodEnd: new Date(dto.periodEnd) }),
      },
      include: {
        student: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });
  }

  async remove(id: string) {
    const payment = await this.findOne(id);
    // Billing would issue it again; cancelling is what makes the decision stick
    if (payment.items.length > 0) {
      throw new BadRequestException(
        'Płatność naliczoną z zajęć anuluj zmianą statusu',
      );
    }
    return this.prisma.payment.delete({ where: { id } });
  }

  /** Credit paid back by hand, e.g. by bank transfer: stops lowering next payments. */
  async refundCredit(studentId: string) {
    return this.billing.withStudentLock(studentId, async (tx) => {
      const where = { studentId, paymentId: null };
      const { _sum } = await tx.paymentItem.aggregate({
        where,
        _sum: { amount: true },
      });
      if (!_sum.amount) {
        throw new BadRequestException('Nie ma kwoty do zwrotu');
      }
      const now = new Date();
      const payment = await tx.payment.create({
        data: {
          studentId,
          amount: _sum.amount,
          description: 'Zwrot pieniędzy',
          status: PaymentStatus.REFUNDED,
          dueDate: now,
          paidAt: now,
        },
      });
      await tx.paymentItem.updateMany({
        where,
        data: { paymentId: payment.id },
      });
      return payment;
    });
  }

  // ── Stripe ────────────────────────────────────────────────────────────────

  async createCheckout(id: string, returnUrl: string) {
    const payment = await this.findOne(id);
    if (
      payment.status !== PaymentStatus.PENDING &&
      payment.status !== PaymentStatus.OVERDUE
    ) {
      throw new BadRequestException(
        'Only PENDING or OVERDUE payments can be checked out',
      );
    }

    const amountGrosze = Math.round(Number(payment.amount) * 100);
    const currency = payment.currency.toLowerCase();

    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      allowed_payment_method_types: ['card'],
      customer_email: payment.student.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: amountGrosze,
            product_data: { name: payment.description },
          },
        },
      ],
      metadata: { paymentId: id },
      success_url: `${returnUrl}?session_id={CHECKOUT_SESSION_ID}&status=success`,
      cancel_url: `${returnUrl}?status=cancelled`,
    });

    await this.prisma.payment.update({
      where: { id },
      data: {
        externalId: session.id,
        paymentProvider: 'stripe',
      },
    });

    return { checkoutUrl: session.url };
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        this.webhookSecret,
      );
    } catch {
      throw new BadRequestException('Invalid Stripe webhook signature');
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const paymentId = session.metadata?.paymentId;
      if (!paymentId) return { received: true };

      const found = await this.prisma.payment.findUnique({
        where: { id: paymentId },
        select: { studentId: true },
      });
      if (!found) {
        this.logger.error(`Stripe paid for a missing payment ${paymentId}`);
        return { received: true };
      }
      const payment = await this.billing.withStudentLock(
        found.studentId,
        (tx) => this.settleByCard(tx, paymentId, session),
      );
      if (!payment) return { received: true };
      await this.billing.syncStudents([payment.studentId]);

      await this.notifications.notifyPaymentConfirmation(payment.studentId, {
        amount: payment.amount.toString(),
        currency: payment.currency,
        description: payment.description,
      });
    }

    return { received: true };
  }

  private async settleByCard(
    tx: Prisma.TransactionClient,
    id: string,
    session: Stripe.Checkout.Session,
  ) {
    const current = await tx.payment.findUniqueOrThrow({ where: { id } });
    if (current.status === PaymentStatus.PAID) {
      // Stripe repeats webhooks; a different session means a second real payment
      if (current.externalId !== session.id) {
        this.logger.warn(`Payment ${id} was paid twice, check ${session.id}`);
      }
      return null;
    }
    // Classes may change while the checkout page is open. What was really paid
    // counts, and the difference carries over to the next payment.
    const paid =
      session.amount_total === null
        ? current.amount
        : new Prisma.Decimal(session.amount_total).div(100);
    const difference = paid.minus(current.amount);
    return tx.payment.update({
      where: { id },
      data: {
        status: PaymentStatus.PAID,
        paidAt: new Date(),
        amount: paid,
        externalId: session.id,
        paymentProvider: 'stripe',
        ...(!difference.isZero() && {
          items: {
            create: {
              sourceId: `stripe:${session.id}`,
              description: 'Różnica we wpłacie kartą',
              amount: difference,
              studentId: current.studentId,
            },
          },
        }),
      },
    });
  }

  // ── Cron ──────────────────────────────────────────────────────────────────

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async markOverdue() {
    // Pobierz przed update, by powiadomić tylko nowo zaległe (updateMany nie zwraca wierszy)
    const becomingOverdue = await this.prisma.payment.findMany({
      where: { status: PaymentStatus.PENDING, dueDate: { lt: new Date() } },
      select: {
        studentId: true,
        amount: true,
        currency: true,
        description: true,
        dueDate: true,
      },
    });

    const result = await this.prisma.payment.updateMany({
      where: { status: PaymentStatus.PENDING, dueDate: { lt: new Date() } },
      data: { status: PaymentStatus.OVERDUE },
    });

    for (const p of becomingOverdue) {
      await this.notifications.notifyPaymentOverdue(p.studentId, {
        amount: p.amount.toString(),
        currency: p.currency,
        description: p.description,
        dueDate: p.dueDate,
      });
    }

    return result;
  }

  async getParentChildIds(parentId: string): Promise<string[]> {
    const links = await this.prisma.parentStudent.findMany({
      where: { parentId },
      select: { studentId: true },
    });
    return links.map((l) => l.studentId);
  }
}
