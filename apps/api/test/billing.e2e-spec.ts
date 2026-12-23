import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import request from 'supertest';
import Stripe from 'stripe';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { BillingService } from '../src/modules/billing/billing.service';
import { PrismaService } from '../src/prisma/prisma.service';

const EMAIL = '@billing.test.com';
const PRICE = 50;

interface PaymentRow {
  id: string;
  amount: string;
  status: string;
  description: string;
  items: { classDate: string; amount: string }[];
}

describe('Billing (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};
  let groupId: string;

  const cleanup = async () => {
    const student = { email: { endsWith: EMAIL } };
    await prisma.payment.deleteMany({ where: { student } });
    await prisma.attendance.deleteMany({ where: { student } });
    await prisma.class.deleteMany({ where: { teacher: student } });
    await prisma.groupStudent.deleteMany({ where: { student } });
    await prisma.groupSchedule.deleteMany({
      where: { group: { teacher: student } },
    });
    await prisma.group.deleteMany({ where: { teacher: student } });
    await prisma.parentStudent.deleteMany({ where: { student } });
    await prisma.notification.deleteMany({ where: { user: student } });
    await prisma.user.deleteMany({ where: student });
  };

  const call = async (
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    as = 'admin',
    body?: object,
  ) => {
    const res = await request(app.getHttpServer())
      [method](`/api/v1${path}`)
      .set('Authorization', `Bearer ${tokens[as]}`)
      .send(body);
    return { status: res.status, body: res.body as unknown };
  };
  const paymentsOf = async (name: string, as = 'admin') => {
    const { body } = await call('get', `/payments?studentId=${ids[name]}`, as);
    const { data, credit } = body as {
      data: PaymentRow[];
      credit: { amount: string; description: string }[];
    };
    return {
      data,
      credit: credit.reduce((sum, i) => sum - Number(i.amount), 0),
      reasons: credit.map((i) => i.description),
    };
  };
  const enrol = (name: string, billFrom?: string) =>
    call('post', `/groups/${groupId}/students/${ids[name]}`, 'admin', {
      billFrom,
    });

  const now = new Date();
  const firstDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      rawBody: true,
    });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);
    await cleanup();

    const secret = app.get(ConfigService).getOrThrow<string>('JWT_SECRET');
    const jwt = app.get(JwtService, { strict: false });
    for (const [name, role] of [
      ['admin', Role.ADMIN],
      ['teacher', Role.TEACHER],
      ['ann', Role.STUDENT],
      ['bob', Role.STUDENT],
      ['parent', Role.PARENT],
    ] as const) {
      const user = await prisma.user.create({
        data: {
          email: `${name}${EMAIL}`,
          passwordHash: 'x',
          firstName: name,
          lastName: 'Billing',
          role,
          emailVerified: true,
        },
      });
      ids[name] = user.id;
      tokens[name] = jwt.sign(
        { sub: user.id, email: user.email, role },
        { secret },
      );
    }
    await prisma.parentStudent.create({
      data: { parentId: ids.parent, studentId: ids.ann },
    });
    const group = await prisma.group.create({
      data: {
        name: 'Billing group',
        teacherId: ids.teacher,
        schedules: {
          create: {
            dayOfWeek: 2,
            startTime: '16:00',
            pricePerClass: PRICE,
            effectiveFrom: new Date(2020, 0, 1),
          },
        },
      },
    });
    groupId = group.id;
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  let total: number;

  it('charges classes generated after the 1st, in one payment with items', async () => {
    expect((await enrol('ann', firstDay)).status).toBe(201);
    const { body } = await call(
      'post',
      `/groups/${groupId}/generate-classes?year=${now.getFullYear()}&month=${now.getMonth() + 1}`,
    );
    total = (body as { created: number }).created;
    expect(total).toBeGreaterThan(3);

    const { data } = await paymentsOf('ann');
    expect(data).toHaveLength(1);
    expect(Number(data[0].amount)).toBe(total * PRICE);
    expect(data[0].items).toHaveLength(total);
  });

  it('charges a new member and stays single when runs overlap', async () => {
    await enrol('bob', firstDay);
    const billing = app.get(BillingService);
    await Promise.all(
      Array.from({ length: 5 }, () => billing.syncStudents([ids.bob])),
    );
    const { data } = await paymentsOf('bob');
    expect(data.map((p) => Number(p.amount))).toEqual([total * PRICE]);
  });

  it('rejects a malformed charging date', async () => {
    expect((await enrol('bob', 'tomorrow')).status).toBe(400);
  });

  it('lowers an unpaid payment and credits a paid one when a class is cancelled', async () => {
    const [annPayment] = (await paymentsOf('ann')).data;
    await call('patch', `/payments/${annPayment.id}/status`, 'admin', {
      status: 'PAID',
    });
    const cls = await prisma.class.findFirstOrThrow({ where: { groupId } });
    await call('patch', `/classes/${cls.id}/status`, 'admin', {
      status: 'CANCELLED',
    });

    const ann = await paymentsOf('ann');
    expect(Number(ann.data[0].amount)).toBe(total * PRICE);
    expect(ann.credit).toBe(PRICE);
    expect(ann.reasons[0]).toMatch(/^Odwołane zajęcia w dniu .+Billing group/);
    const bob = await paymentsOf('bob');
    expect(Number(bob.data[0].amount)).toBe((total - 1) * PRICE);
    expect(bob.credit).toBe(0);
  });

  it('shows credit to the student and their parent only', async () => {
    expect((await paymentsOf('ann', 'ann')).credit).toBe(PRICE);
    expect((await paymentsOf('ann', 'parent')).credit).toBe(PRICE);
    // A student asking for someone else gets their own data
    expect((await paymentsOf('ann', 'bob')).credit).toBe(0);
    const foreign = await call(
      'get',
      `/payments?studentId=${ids.bob}`,
      'parent',
    );
    expect(foreign.status).toBe(403);
    const refund = await call(
      'post',
      `/payments/credit/${ids.ann}/refund`,
      'ann',
    );
    expect(refund.status).toBe(403);
  });

  it('uses credit on the next payment', async () => {
    await call('post', '/classes', 'admin', {
      title: 'Conversation',
      scheduledAt: new Date(Date.now() + 864e5).toISOString(),
      durationMin: 60,
      studentId: ids.ann,
      teacherId: ids.teacher,
      pricePerClass: '120',
    });
    const { data, credit } = await paymentsOf('ann');
    const single = data.find((p) => p.description.startsWith('Conversation'))!;
    expect(Number(single.amount)).toBe(120 - PRICE);
    expect(credit).toBe(0);
  });

  it('carries over the difference when the card payment was for an older amount', async () => {
    const [payment] = (await paymentsOf('bob')).data;
    const payload = JSON.stringify({
      id: 'evt_test',
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_billing_test',
          amount_total: total * PRICE * 100,
          metadata: { paymentId: payment.id },
        },
      },
    });
    const signature = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: app.get(ConfigService).getOrThrow('STRIPE_WEBHOOK_SECRET'),
    });
    // Stripe may deliver the same event twice
    for (let i = 0; i < 2; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/payments/webhook/stripe')
        .set('stripe-signature', signature)
        .set('Content-Type', 'application/json')
        .send(payload)
        .expect(200);
    }
    const bob = await paymentsOf('bob');
    expect(bob.data[0]).toMatchObject({ status: 'PAID' });
    expect(Number(bob.data[0].amount)).toBe(total * PRICE);
    expect(bob.credit).toBe(PRICE);
  });

  it('records a credit paid back by hand', async () => {
    const path = `/payments/credit/${ids.bob}/refund`;
    expect((await call('post', path)).status).toBe(201);
    expect((await call('post', path)).status).toBe(400);
    await app.get(BillingService).syncStudents([ids.bob]);
    expect((await paymentsOf('bob')).credit).toBe(0);
  });

  it('refuses to delete a payment billed from classes', async () => {
    const [payment] = (await paymentsOf('bob')).data;
    expect((await call('delete', `/payments/${payment.id}`)).status).toBe(400);
  });
});
