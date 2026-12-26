/**
 * Zmyślona szkoła na staging. Uruchamia ją scripts/staging.sh wewnątrz kontenera API.
 * Działa tylko na pustej bazie, więc nie nadpisze zmian testera.
 */
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const argon2 = require('argon2');

const DAY = 24 * 60 * 60 * 1000;
const now = new Date();
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  if (process.env.NODE_ENV !== 'staging') throw new Error('Tylko NODE_ENV=staging');
  if (!process.env.STAGING_PASSWORD) throw new Error('Brak STAGING_PASSWORD');
  if (await prisma.user.count()) {
    console.log('Baza ma już dane, pomijam zakładanie szkoły.');
    return;
  }
  const passwordHash = await argon2.hash(process.env.STAGING_PASSWORD);

  await prisma.$transaction(
    async (db) => {
      const user = (role, email, firstName, lastName, extra = {}) =>
        db.user.create({
          data: {
            role, firstName, lastName, passwordHash,
            email: `${email}@example.com`,
            emailVerified: true,
            ...extra,
          },
        });

      await user('ADMIN', 'admin', 'Testowy', 'Administrator');
      const anna = await user('TEACHER', 'nauczyciel', 'Anna', 'Przykładowa', { phone: '500000001' });
      const marek = await user('TEACHER', 'marek.wzorowy', 'Marek', 'Wzorowy', { phone: '500000002' });
      const lucia = await user('TEACHER', 'lucia.demo', 'Lucía', 'Demo', { phone: '500000003' });

      const adults = [];
      for (const [email, first, last] of [
        ['uczen', 'Jan', 'Testowy'],
        ['ola.probna', 'Aleksandra', 'Próbna'],
        ['piotr.demo', 'Piotr', 'Demonstracyjny'],
        ['kasia.wzor', 'Katarzyna', 'Wzorcowa'],
        ['tomek.makieta', 'Tomasz', 'Makieta'],
        ['ewa.szkic', 'Ewa', 'Szkic'],
        ['adam.przyklad', 'Adam', 'Przykład'],
      ]) adults.push(await user('STUDENT', email, first, last));

      const kids = [];
      for (const [email, first, last] of [
        ['zosia.fikcyjna', 'Zofia', 'Fikcyjna'],
        ['antek.fikcyjny', 'Antoni', 'Fikcyjny'],
        ['hania.umowna', 'Hanna', 'Umowna'],
        ['kuba.umowny', 'Jakub', 'Umowny'],
        ['lena.zmyslona', 'Lena', 'Zmyślona'],
      ]) kids.push(await user('STUDENT', email, first, last, { isMinor: true }));

      const parents = [
        await user('PARENT', 'rodzic', 'Monika', 'Fikcyjna', { phone: '500000011' }),
        await user('PARENT', 'robert.umowny', 'Robert', 'Umowny', { phone: '500000012' }),
        await user('PARENT', 'beata.zmyslona', 'Beata', 'Zmyślona', { phone: '500000013' }),
      ];
      await db.parentStudent.createMany({
        data: [[0, 0], [0, 1], [1, 2], [1, 3], [2, 4]].map(([p, k]) => ({
          parentId: parents[p].id,
          studentId: kids[k].id,
          // The first parent has not agreed yet, to show the request
          consentAt: p === 0 ? null : now,
        })),
      });

      // Waiting for the school to call and agree on a group
      await user('STUDENT', 'iga.nowa', 'Iga', 'Nowa', { phone: '500000021' });
      await user('PARENT', 'pawel.nowy', 'Paweł', 'Nowy', { phone: '500000023' });
      await user('STUDENT', 'stas.nowy', 'Stanisław', 'Nowy', {
        isMinor: true,
        asStudent: {
          create: {
            consentAt: now,
            parent: {
              create: { role: 'PARENT', firstName: 'Marta', lastName: 'Nowa', passwordHash, email: 'marta.nowa@example.com', emailVerified: true, phone: '500000022' },
            },
          },
        },
      });

      const groups = [
        { name: 'Angielski B1 – dorośli', language: 'Angielski', level: 'B1', teacher: anna, students: adults.slice(0, 4), day: 0, time: '18:00', price: 60 },
        { name: 'Angielski A1 – dzieci', language: 'Angielski', level: 'A1', teacher: anna, students: kids.slice(0, 4), day: 2, time: '16:00', price: 50 },
        { name: 'Niemiecki A2', language: 'Niemiecki', level: 'A2', teacher: marek, students: [...adults.slice(3, 6), kids[4]], day: 1, time: '17:30', price: 65 },
        { name: 'Hiszpański od podstaw', language: 'Hiszpański', level: 'A1', teacher: lucia, students: [adults[0], adults[5], adults[6]], day: 3, time: '19:00', price: 70 },
      ];

      // Znacznik przypomnienia, żeby cron nie wysyłał maili o zmyślonych zajęciach.
      const reminderSentAt = now;
      const addClass = async ({ students, ...data }, index) => {
        const past = data.scheduledAt < now;
        const status = data.status ?? (past ? 'COMPLETED' : 'SCHEDULED');
        await db.class.create({
          data: {
            ...data,
            // Google is off here; opens the Meet home page, not a real meeting
            meetLink: 'https://meet.google.com/',
            status,
            reminderSentAt,
            attendances:
              status === 'COMPLETED'
                ? {
                    create: students.map((s, i) => {
                      const mark = ['PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'ABSENT', 'PRESENT', 'EXCUSED'][(index * 3 + i) % 8];
                      return {
                        studentId: s.id,
                        status: mark,
                        absenceNotifiedAt: mark === 'ABSENT' ? now : null,
                      };
                    }),
                  }
                : undefined,
          },
        });
      };
      const at = (day, time, week) => {
        const [h, m] = time.split(':').map(Number);
        const monday = now.getDate() - ((now.getDay() + 6) % 7);
        return new Date(now.getFullYear(), now.getMonth(), monday + day + week * 7, h, m);
      };

      for (const [g, group] of groups.entries()) {
        const created = await db.group.create({
          data: {
            name: group.name,
            description: 'Grupa testowa na potrzeby stagingu.',
            language: group.language,
            level: group.level,
            maxStudents: 6,
            teacherId: group.teacher.id,
            students: { create: group.students.map((s) => ({ studentId: s.id })) },
            schedules: {
              create: {
                dayOfWeek: group.day,
                startTime: group.time,
                pricePerClass: group.price,
                effectiveFrom: at(0, '00:00', -8),
              },
            },
            materials: {
              create: {
                material: {
                  create: {
                    title: `Materiały: ${group.name}`,
                    description: 'Przykładowy link.',
                    type: 'LINK',
                    url: 'https://example.com',
                    uploadedBy: group.teacher.id,
                  },
                },
              },
            },
          },
          include: { schedules: true },
        });
        for (let week = -6; week <= 4; week++) {
          const cancelled = week === -2 && g === 2;
          await addClass(
            {
              title: group.name,
              groupId: created.id,
              teacherId: group.teacher.id,
              scheduleId: created.schedules[0].id,
              scheduledAt: at(group.day, group.time, week),
              pricePerClass: group.price,
              // The payments below cover this month, billing takes over from the next one
              billing: at(group.day, group.time, week) >= new Date(now.getFullYear(), now.getMonth() + 1, 1) ? 'MONTHLY' : null,
              students: group.students,
              ...(cancelled && { status: 'CANCELLED', cancelReason: 'Choroba lektora' }),
            },
            week + 6 + g,
          );
        }

        for (const [i, s] of group.students.entries()) {
          const payment = {
            studentId: s.id,
            groupId: created.id,
            amount: group.price * 4,
            reminderSentAt,
          };
          const overdue = i === 1;
          await db.payment.createMany({
            data: [
              {
                ...payment,
                description: `${group.name} – poprzedni miesiąc`,
                dueDate: new Date(now.getTime() - 25 * DAY),
                status: overdue ? 'OVERDUE' : 'PAID',
                paidAt: overdue ? null : new Date(now.getTime() - (27 - i) * DAY),
              },
              {
                ...payment,
                description: `${group.name} – bieżący miesiąc`,
                dueDate: new Date(now.getTime() + 14 * DAY),
                status: i === 0 ? 'PAID' : 'PENDING',
                paidAt: i === 0 ? new Date(now.getTime() - DAY) : null,
              },
            ],
          });
        }
      }

      for (let week = -3; week <= 3; week++) {
        await addClass(
          {
            title: 'Konwersacje 1:1',
            studentId: adults[6].id,
            teacherId: marek.id,
            scheduledAt: at(4, '15:00', week),
            pricePerClass: 120,
            students: [adults[6]],
          },
          week + 3,
        );
      }
    },
    { timeout: 60000 },
  );
  console.log('Zmyślona szkoła założona.');
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
