import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Trasy, na które rola w ogóle ma wstęp. Wszystko spoza listy musi dać 401/403,
 * więc nowa trasa otwarta dla nie-admina wywróci test, dopóki ktoś świadomie jej
 * tu nie dopisze. Czyj jest zasób, sprawdza `e2e/access-control.spec.ts`.
 */
const PUBLIC = [
  'GET /health',
  'POST /auth/login',
  'POST /auth/register',
  'GET /auth/verify-email',
  'POST /auth/resend-verification',
  'POST /auth/forgot-password',
  'POST /auth/reset-password',
  'POST /auth/refresh',
  'POST /auth/logout',
  'POST /payments/webhook/stripe',
];
const EVERY_USER = [
  'GET /auth/me',
  'GET /classes',
  'GET /groups/:id',
  'GET /materials/by-classes',
  'GET /materials/group/:groupId',
  'GET /attendance/student/:studentId',
  'GET /notifications',
  'GET /notifications/unread-count',
  'PATCH /notifications/read-all',
  'PATCH /notifications/:id/read',
  'GET /reports/my-data',
];
const MATERIALS_READ = [
  'GET /materials',
  'GET /materials/:id',
  'GET /materials/:id/file',
  'GET /materials/class/:classId',
];
const PAYER = [
  'GET /payments',
  'GET /payments/:id',
  'POST /payments/:id/checkout',
  'GET /users/:id',
];
const ALLOWED: Record<string, string[]> = {
  STUDENT: [...EVERY_USER, ...MATERIALS_READ, ...PAYER],
  PARENT: [
    ...EVERY_USER,
    ...PAYER,
    'GET /materials/:id/file',
    'POST /auth/setup-child',
    'POST /users/children/:studentId/consent',
  ],
  TEACHER: [
    ...EVERY_USER,
    ...MATERIALS_READ,
    'GET /groups',
    'GET /classes/:id',
    'PATCH /classes/:id/status',
    'GET /attendance',
    'PATCH /attendance/bulk',
    'GET /users/:id/stats',
    'POST /materials',
    'POST /materials/upload',
    'DELETE /materials/:id',
    'POST /materials/:id/classes/:classId',
    'DELETE /materials/:id/classes/:classId',
    'POST /materials/:id/groups/:groupId',
    'DELETE /materials/:id/groups/:groupId',
  ],
};

interface Layer {
  route?: { path: string; methods: Record<string, boolean> };
}

describe('Macierz dostępu (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let routes: string[];
  const emails = Object.keys(ALLOWED).map((r) => `matrix.${r}@test.com`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: { in: emails } } });

    const express = app.getHttpAdapter().getInstance() as {
      router: { stack: Layer[] };
    };
    routes = express.router.stack.flatMap(({ route }) =>
      // Middleware access-logu też jest „trasą” (`/api/v1/*path`) — pomijamy.
      route?.path.startsWith('/api/v1/') && !route.path.includes('*')
        ? Object.keys(route.methods).map(
            (m) => `${m.toUpperCase()} ${route.path.replace('/api/v1', '')}`,
          )
        : [],
    );
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  /** Trasy, na których strażnicy przepuścili żądanie. */
  async function reachable(token?: string): Promise<string[]> {
    const open: string[] = [];
    for (const route of routes) {
      const [method, path] = route.split(' ');
      const url = `/api/v1${path.replace(/:\w+/g, 'nieistnieje')}`;
      const verb = method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete';
      const req = request(app.getHttpServer())[verb](url);
      if (token) void req.set('Authorization', `Bearer ${token}`);
      const res = await req;
      if (res.status !== 401 && res.status !== 403) open.push(route);
    }
    return open;
  }

  it('znajduje trasy — pusta lista dawałaby zielony test bez pokrycia', () => {
    expect(routes.length).toBeGreaterThan(60);
  });

  it('anonim wchodzi wyłącznie na trasy publiczne', async () => {
    const extra = (await reachable()).filter((r) => !PUBLIC.includes(r));
    expect(extra).toEqual([]);
  });

  it.each(Object.keys(ALLOWED))(
    '%s nie wychodzi poza swoją listę',
    async (role) => {
      const user = await prisma.user.create({
        data: {
          email: `matrix.${role}@test.com`,
          passwordHash: 'x',
          firstName: 'Matrix',
          lastName: role,
          role: role as Role,
          emailVerified: true,
        },
      });
      const token = app
        .get(JwtService, { strict: false })
        .sign(
          { sub: user.id, email: user.email, role },
          { secret: app.get(ConfigService).getOrThrow<string>('JWT_SECRET') },
        );
      const extra = (await reachable(token)).filter(
        (r) => !PUBLIC.includes(r) && !ALLOWED[role].includes(r),
      );
      expect(extra).toEqual([]);
    },
  );
});
