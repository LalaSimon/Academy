import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import cookieParser from 'cookie-parser';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Workbook } from 'exceljs';
import { Role } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { MailService } from '../src/modules/mail/mail.service';
import { BillingService } from '../src/modules/billing/billing.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Users (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let sendLink: jest.SpyInstance<
    Promise<void>,
    Parameters<MailService['sendVerificationEmail']>
  >;

  const admin = {
    email: 'admin.users@test.com',
    password: 'Admin1234!',
    firstName: 'Admin',
    lastName: 'Test',
    role: Role.ADMIN,
  };
  const student = {
    email: 'student.users@test.com',
    password: 'Student1234!',
    firstName: 'Anna',
    lastName: 'Nowak',
    role: Role.STUDENT,
  };

  // Wszystkie konta dotykane przez ten suite — czyszczone przed i po przebiegu,
  // żeby powtórne uruchomienie na tej samej bazie nie padało na unique(email).
  const testEmails = [
    admin.email,
    student.email,
    'delete.me@test.com',
    'parent.link@test.com',
  ];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    sendLink = jest
      .spyOn(app.get(MailService), 'sendVerificationEmail')
      .mockResolvedValue();

    await prisma.user.deleteMany({
      where: { email: { in: testEmails } },
    });
    await prisma.user.create({
      data: {
        ...admin,
        passwordHash: await argon2.hash(admin.password),
        password: undefined,
        // Login odrzuca konta niezweryfikowane (Faza 3.6)
        emailVerified: true,
      } as never,
    });

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: admin.password });
    adminToken = res.body.accessToken as string;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: testEmails } },
    });
    await app.close();
  });

  // ─── GET /users ───────────────────────────────────────────────────────────
  describe('GET /api/v1/users', () => {
    it('should return paginated user list for admin', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.data).toBeInstanceOf(Array);
      expect(res.body.total).toBeDefined();
      expect(res.body.totalPages).toBeDefined();
    });

    it('should return 401 without token', async () => {
      await request(app.getHttpServer()).get('/api/v1/users').expect(401);
    });

    it('should filter by role', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/users?role=ADMIN')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      res.body.data.forEach((u: { role: string }) =>
        expect(u.role).toBe('ADMIN'),
      );
    });
  });

  describe('GET /api/v1/users?unassigned=true', () => {
    it('lists students without a group or 1:1 classes and parents without a child', async () => {
      const make = (key: string, extra: object = {}) =>
        prisma.user.create({
          data: {
            email: `${key}.waiting@test.com`,
            passwordHash: 'x',
            firstName: key,
            lastName: 'Waiting',
            ...extra,
          },
        });
      const scheduledAt = new Date();
      const teacher = await make('teacher', { role: Role.TEACHER });
      const group = await prisma.group.create({
        data: { name: 'Waiting group', teacherId: teacher.id },
      });
      await make('fresh');
      await make('onlyCancelled', {
        individualClasses: {
          create: { title: 'x', scheduledAt, status: 'CANCELLED' },
        },
      });
      await make('individual', {
        individualClasses: { create: { title: 'x', scheduledAt } },
      });
      const member = await make('member', {
        studentGroups: { create: { groupId: group.id } },
      });
      await make('former', {
        studentGroups: { create: { groupId: group.id, isActive: false } },
      });
      await make('inactive', { isActive: false });
      await make('parentAlone', { role: Role.PARENT });
      await make('parentOfMember', {
        role: Role.PARENT,
        asParent: { create: { studentId: member.id } },
      });

      try {
        const res = await request(app.getHttpServer())
          .get('/api/v1/users?unassigned=true&search=Waiting')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);
        const { data } = res.body as { data: { firstName: string }[] };
        expect(data.map((u) => u.firstName)).toEqual([
          'fresh',
          'onlyCancelled',
          'parentAlone',
        ]);
      } finally {
        await prisma.class.deleteMany({
          where: { student: { lastName: 'Waiting' } },
        });
        await prisma.groupStudent.deleteMany({ where: { groupId: group.id } });
        await prisma.parentStudent.deleteMany({
          where: { parent: { lastName: 'Waiting' } },
        });
        await prisma.group.delete({ where: { id: group.id } });
        await prisma.user.deleteMany({ where: { lastName: 'Waiting' } });
      }
    });
  });

  describe('POST /api/v1/auth/resend-verification/:userId', () => {
    it('sends a working link, but not when there is nothing to confirm', async () => {
      sendLink.mockClear();
      const make = (key: string, extra: object = {}) =>
        prisma.user.create({
          data: {
            email: `${key}.resend@test.com`,
            passwordHash: 'x',
            firstName: key,
            lastName: 'Resend',
            ...extra,
          },
        });
      const resend = (id: string) =>
        request(app.getHttpServer())
          .post(`/api/v1/auth/resend-verification/${id}`)
          .set('Authorization', `Bearer ${adminToken}`);

      try {
        const waiting = await make('waiting');
        await resend(waiting.id).expect(204);
        const { to, verifyUrl } = sendLink.mock.calls[0][0];
        expect(to).toBe(waiting.email);

        const token = new URL(verifyUrl).searchParams.get('token');
        await request(app.getHttpServer())
          .get(`/api/v1/auth/verify-email?token=${token}`)
          .expect(200);

        await resend(waiting.id).expect(409);
        await resend((await make('child', { isMinor: true })).id).expect(409);
        await resend('missing').expect(404);
        expect(sendLink).toHaveBeenCalledTimes(1);
      } finally {
        await prisma.user.deleteMany({ where: { lastName: 'Resend' } });
      }
    });
  });

  // ─── POST /users ──────────────────────────────────────────────────────────
  describe('POST /api/v1/users', () => {
    it('should create a new user', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(student)
        .expect(201);

      expect(res.body.email).toBe(student.email);
      expect(res.body.passwordHash).toBeUndefined();
      expect(sendLink).toHaveBeenCalledWith(
        expect.objectContaining({ to: student.email }),
      );
    });

    it('should return 409 for duplicate email', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(student)
        .expect(409);
    });

    it('links a child to an existing parent, and never leaves one without', async () => {
      const make = (key: string, role: Role) =>
        prisma.user.create({
          data: {
            email: `${key}.family@test.com`,
            passwordHash: 'x',
            firstName: key,
            lastName: 'Family',
            role,
          },
        });
      const childEmail = 'child.family@test.com';
      const addChild = (extra: object) =>
        request(app.getHttpServer())
          .post('/api/v1/users')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            email: childEmail,
            password: 'Child1234!',
            firstName: 'child',
            lastName: 'Family',
            role: 'STUDENT',
            isMinor: true,
            ...extra,
          });
      const parentData = (email: string) => ({
        parentData: {
          email,
          password: 'Parent1234!',
          firstName: 'typed',
          lastName: 'Family',
        },
      });

      try {
        const parent = await make('parent', Role.PARENT);
        const teacher = await make('teacher', Role.TEACHER);

        const res = await addChild(parentData(parent.email)).expect(409);
        expect(res.body).toEqual({
          message: 'PARENT_EXISTS',
          parent: { id: parent.id, firstName: 'parent', lastName: 'Family' },
        });
        await addChild(parentData(teacher.email)).expect(409);
        await addChild(parentData(childEmail)).expect(409);
        await addChild({ existingParentId: teacher.id }).expect(409);
        await addChild({ existingParentId: 'missing' }).expect(404);
        expect(await prisma.user.count({ where: { email: childEmail } })).toBe(
          0,
        );

        const child = await addChild({ existingParentId: parent.id });
        expect(child.status).toBe(201);
        expect(
          await prisma.parentStudent.findMany({
            where: { studentId: child.body.id },
          }),
        ).toEqual([
          expect.objectContaining({ parentId: parent.id, consentAt: null }),
        ]);
      } finally {
        await prisma.parentStudent.deleteMany({
          where: { student: { lastName: 'Family' } },
        });
        await prisma.user.deleteMany({ where: { lastName: 'Family' } });
      }
    });

    it('should return 400 for invalid payload', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ email: 'bad', password: '123' })
        .expect(400);
    });
  });

  // ─── GET /users/:id ───────────────────────────────────────────────────────
  describe('GET /api/v1/users/:id', () => {
    let studentId: string;

    beforeAll(async () => {
      const u = await prisma.user.findUnique({
        where: { email: student.email },
      });
      studentId = u!.id;
    });

    it('should return user with relations', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/users/${studentId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.id).toBe(studentId);
      expect(res.body.studentGroups).toBeInstanceOf(Array);
    });

    it('should return 404 for unknown id', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/users/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });
  });

  // ─── PATCH /users/:id ─────────────────────────────────────────────────────
  describe('PATCH /api/v1/users/:id', () => {
    let studentId: string;

    beforeAll(async () => {
      const u = await prisma.user.findUnique({
        where: { email: student.email },
      });
      studentId = u!.id;
    });

    it('should update user fields', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/users/${studentId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ firstName: 'Zofia' })
        .expect(200);

      expect(res.body.firstName).toBe('Zofia');
    });
  });

  // ─── DELETE /users/:id ────────────────────────────────────────────────────
  describe('DELETE /api/v1/users/:id', () => {
    it('should delete user and return 204', async () => {
      const tmp = await prisma.user.create({
        data: {
          email: 'delete.me@test.com',
          passwordHash: 'x',
          firstName: 'Del',
          lastName: 'Me',
          role: Role.STUDENT,
        },
      });

      await request(app.getHttpServer())
        .delete(`/api/v1/users/${tmp.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);
      expect(await prisma.user.count({ where: { id: tmp.id } })).toBe(0);
    });

    describe('with history', () => {
      const ids: Record<string, string> = {};
      let groupId: string;
      const erase = (id: string) =>
        request(app.getHttpServer())
          .delete(`/api/v1/users/${id}`)
          .set('Authorization', `Bearer ${adminToken}`);
      const blockersOf = async (id: string) => {
        const res = await erase(id);
        expect(res.status).toBe(409);
        return (res.body as { blockers: string[] }).blockers;
      };

      beforeAll(async () => {
        for (const [key, role] of [
          ['teacher', Role.TEACHER],
          ['parent', Role.PARENT],
          ['child', Role.STUDENT],
        ] as const) {
          const user = await prisma.user.create({
            data: {
              email: `${key}.erase@test.com`,
              passwordHash: 'x',
              firstName: 'Zuzanna',
              lastName: 'Kasowalna',
              phone: '500600700',
              role,
            },
          });
          ids[key] = user.id;
        }
        const group = await prisma.group.create({
          data: {
            name: 'Erase group',
            teacherId: ids.teacher,
            students: { create: { studentId: ids.child } },
          },
        });
        groupId = group.id;
        await prisma.parentStudent.create({
          data: { parentId: ids.parent, studentId: ids.child },
        });
        const past = await prisma.class.create({
          data: {
            title: 'Angielski z Zuzanna',
            description: 'Trudności z wymową',
            studentId: ids.child,
            teacherId: ids.teacher,
            scheduledAt: new Date(Date.now() - 86_400_000),
          },
        });
        await prisma.attendance.create({
          data: { classId: past.id, studentId: ids.child, note: 'Chora' },
        });
        await prisma.class.create({
          data: {
            title: 'Upcoming',
            studentId: ids.child,
            teacherId: ids.teacher,
            scheduledAt: new Date(Date.now() + 86_400_000),
          },
        });
        await prisma.payment.create({
          data: {
            studentId: ids.child,
            amount: 60,
            description: 'Lekcja: Kasowalna',
            dueDate: new Date(),
            items: {
              create: {
                studentId: ids.child,
                sourceId: past.id,
                description: 'Angielski z Zuzanna',
                amount: 60,
              },
            },
          },
        });
        await prisma.notification.create({
          data: { userId: ids.child, type: 'GENERAL', title: 'x', body: 'x' },
        });
      });

      afterAll(async () => {
        const people = { in: Object.values(ids) };
        await prisma.payment.deleteMany({ where: { studentId: people } });
        await prisma.attendance.deleteMany({ where: { studentId: people } });
        await prisma.class.deleteMany({ where: { teacherId: people } });
        await prisma.notification.deleteMany({ where: { userId: people } });
        await prisma.parentStudent.deleteMany({ where: { parentId: people } });
        await prisma.groupStudent.deleteMany({ where: { groupId } });
        await prisma.group.delete({ where: { id: groupId } });
        await prisma.user.deleteMany({ where: { id: people } });
      });

      it('exports own data and the children, and nobody else', async () => {
        const me = await prisma.user.findUniqueOrThrow({
          where: { email: admin.email },
        });
        const past = await prisma.class.findFirstOrThrow({
          where: { title: 'Angielski z Zuzanna' },
        });
        await prisma.attendance.create({
          data: { classId: past.id, studentId: me.id, note: 'Someone else' },
        });
        const exportOf = async (id: string) => {
          const token = app.get(JwtService, { strict: false }).sign(
            { sub: id },
            {
              secret: app.get(ConfigService).getOrThrow<string>('JWT_SECRET'),
            },
          );
          const res = await request(app.getHttpServer())
            .get('/api/v1/reports/my-data')
            .set('Authorization', `Bearer ${token}`)
            .buffer()
            .parse((stream, done) => {
              const chunks: Buffer[] = [];
              stream.on('data', (chunk: Buffer) => chunks.push(chunk));
              stream.on('end', () => done(null, Buffer.concat(chunks)));
            })
            .expect(200);
          const workbook = new Workbook();
          await workbook.xlsx.load(res.body as ArrayBuffer);
          return JSON.stringify(
            workbook.worksheets.map((ws) => [ws.name, ws.getSheetValues()]),
          );
        };

        const [parent, child, teacher] = await Promise.all(
          [ids.parent, ids.child, ids.teacher].map(exportOf),
        );
        await prisma.attendance.deleteMany({ where: { studentId: me.id } });

        for (const file of [parent, child]) {
          for (const text of [
            'child.erase@test.com',
            'Erase group',
            'Angielski z Zuzanna',
            'Trudności z wymową',
            'Chora',
            'Lekcja: Kasowalna',
          ])
            expect(file).toContain(text);
        }
        expect(parent).toContain('parent.erase@test.com');
        expect(child).not.toContain('parent.erase@test.com');
        expect(teacher).toContain('Zajęcia 1:1');
        expect(teacher).not.toMatch(/Angielski z|wymową|Chora|child\.erase/);
        for (const file of [parent, child, teacher])
          expect(file).not.toMatch(/Someone else|passwordHash/);
      });

      it('refuses while something is still open and changes nothing', async () => {
        expect(await blockersOf(ids.child)).toEqual([
          'IN_GROUP',
          'UPCOMING_CLASSES',
          'UNSETTLED_PAYMENTS',
        ]);
        expect(await blockersOf(ids.teacher)).toEqual([
          'LEADS_GROUP',
          'UPCOMING_CLASSES',
        ]);
        expect(await blockersOf(ids.parent)).toEqual(['HAS_CHILDREN']);
        const me = await prisma.user.findUniqueOrThrow({
          where: { email: admin.email },
        });
        expect(await blockersOf(me.id)).toEqual(['OWN_ACCOUNT']);

        const child = await prisma.user.findUniqueOrThrow({
          where: { id: ids.child },
          include: { notifications: true, asStudent: true },
        });
        expect(child.firstName).toBe('Zuzanna');
        expect(child.notifications).toHaveLength(1);
        expect(child.asStudent).toHaveLength(1);
      });

      it('removes personal data and keeps payments and attendance', async () => {
        await prisma.groupStudent.updateMany({
          where: { studentId: ids.child },
          data: { isActive: false },
        });
        await prisma.class.updateMany({
          where: { title: 'Upcoming' },
          data: { status: 'CANCELLED' },
        });
        await prisma.payment.updateMany({
          where: { studentId: ids.child },
          data: { status: 'PAID', paidAt: new Date() },
        });
        await erase(ids.child).expect(204);

        const child = await prisma.user.findUniqueOrThrow({
          where: { id: ids.child },
          include: {
            payments: { include: { items: true } },
            attendances: true,
            individualClasses: true,
            notifications: true,
            asStudent: true,
            studentGroups: true,
          },
        });
        expect(JSON.stringify(child)).not.toMatch(
          /Zuzanna|Kasowalna|child\.erase|500600700|Chora|wymową/i,
        );
        expect(Number(child.payments[0].amount)).toBe(60);
        expect(child.payments[0].items).toHaveLength(1);
        expect(child.attendances).toHaveLength(1);
        expect(child.isActive).toBe(false);
        expect([
          ...child.notifications,
          ...child.asStudent,
          ...child.studentGroups,
        ]).toEqual([]);
      });

      it('hides an erased person and frees the parent', async () => {
        const get = (path: string) =>
          request(app.getHttpServer())
            .get(`/api/v1${path}`)
            .set('Authorization', `Bearer ${adminToken}`);
        await get(`/users/${ids.child}`).expect(404);
        const list = await get('/users?search=erased').expect(200);
        expect((list.body as { total: number }).total).toBe(0);
        // No history of their own, so the row goes too
        await erase(ids.parent).expect(204);
        expect(await prisma.user.count({ where: { id: ids.parent } })).toBe(0);
      });

      it('does not bill an erased person again', async () => {
        await prisma.class.updateMany({
          where: { studentId: ids.child },
          data: { billing: 'SINGLE', pricePerClass: 90, status: 'SCHEDULED' },
        });
        await app.get(BillingService).syncStudents([ids.child]);
        expect(
          await prisma.payment.count({ where: { studentId: ids.child } }),
        ).toBe(1);
      });
    });
  });

  // ─── Parent ↔ Student link ─────────────────────────────────────────────────
  describe('Parent ↔ Student link', () => {
    let parentId: string;
    let studentId: string;

    beforeAll(async () => {
      const [parent, s] = await Promise.all([
        prisma.user.create({
          data: {
            email: 'parent.link@test.com',
            passwordHash: 'x',
            firstName: 'Rodzic',
            lastName: 'Link',
            role: Role.PARENT,
          },
        }),
        prisma.user.findUnique({ where: { email: student.email } }),
      ]);
      parentId = parent.id;
      studentId = s!.id;
    });

    afterAll(async () => {
      await prisma.user.deleteMany({
        where: { email: 'parent.link@test.com' },
      });
    });

    it('should link parent to student', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/users/${parentId}/students/${studentId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(201);
    });

    it('records consent only from the linked parent, once', async () => {
      const jwt = app.get(JwtService, { strict: false });
      const secret = app.get(ConfigService).getOrThrow<string>('JWT_SECRET');
      const consent = (role: Role, sub: string, child: string) =>
        request(app.getHttpServer())
          .post(`/api/v1/users/children/${child}/consent`)
          .set(
            'Authorization',
            `Bearer ${jwt.sign({ sub, email: 'x', role }, { secret })}`,
          );
      const date = async () =>
        (
          await prisma.parentStudent.findUniqueOrThrow({
            where: { parentId_studentId: { parentId, studentId } },
          })
        ).consentAt;

      await request(app.getHttpServer())
        .post(`/api/v1/users/children/${studentId}/consent`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(403);
      await consent(Role.PARENT, parentId, 'someone-elses-child').expect(403);
      expect(await date()).toBeNull();

      await consent(Role.PARENT, parentId, studentId).expect(204);
      const first = await date();
      expect(first).toBeInstanceOf(Date);
      await consent(Role.PARENT, parentId, studentId).expect(204);
      expect(await date()).toEqual(first);
    });

    it('creates no child account without consent', async () => {
      const token = app.get(JwtService, { strict: false }).sign(
        { sub: parentId, email: 'x', role: Role.PARENT },
        {
          secret: app.get(ConfigService).getOrThrow<string>('JWT_SECRET'),
        },
      );
      for (const parentConsent of [undefined, false, 'true']) {
        await request(app.getHttpServer())
          .post('/api/v1/auth/setup-child')
          .set('Authorization', `Bearer ${token}`)
          .send({
            firstName: 'Bez',
            lastName: 'Zgody',
            password: 'Child1234!',
            parentConsent,
          })
          .expect(400);
      }
    });

    it('should unlink parent from student', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/users/${parentId}/students/${studentId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);
    });
  });
});
