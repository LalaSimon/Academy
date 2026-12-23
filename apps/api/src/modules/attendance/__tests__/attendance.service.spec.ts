import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';
import { AttendanceService } from '../attendance.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';

const notificationsMock = { notifyAbsence: jest.fn() };

const mockAttendance = {
  id: 'att1',
  status: AttendanceStatus.PRESENT,
  note: null,
  markedAt: new Date(),
  student: {
    id: 'stu1',
    firstName: 'Anna',
    lastName: 'Nowak',
    email: 'anna@test.com',
  },
};

const mockClass = {
  student: null,
  attendances: [mockAttendance],
  group: {
    students: [
      {
        student: {
          id: 'stu1',
          firstName: 'Anna',
          lastName: 'Nowak',
          email: 'anna@test.com',
        },
      },
    ],
  },
};

const prismaMock = {
  class: { findUnique: jest.fn() },
  group: { findMany: jest.fn() },
  attendance: {
    findMany: jest.fn(),
    createMany: jest.fn(),
    upsert: jest.fn(),
    updateMany: jest.fn(),
  },
  groupStudent: {
    findMany: jest.fn().mockResolvedValue([]),
  },
  $transaction: jest.fn((ops: unknown[]) => Promise.all(ops)),
};

describe('AttendanceService', () => {
  let service: AttendanceService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AttendanceService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: NotificationsService, useValue: notificationsMock },
      ],
    }).compile();
    service = module.get(AttendanceService);
    jest.clearAllMocks();
  });

  describe('getForClass', () => {
    it('returns unmarked students without writing anything', async () => {
      const zofia = { ...mockAttendance.student, id: 'stu2', lastName: 'Bąk' };
      prismaMock.class.findUnique.mockResolvedValue({
        ...mockClass,
        group: { students: [...mockClass.group.students, { student: zofia }] },
      });

      const result = await service.getForClass('cls1');

      expect(result.map((r) => [r.student.id, r.status])).toEqual([
        ['stu2', null],
        ['stu1', 'PRESENT'],
      ]);
      expect(prismaMock.attendance.createMany).not.toHaveBeenCalled();
    });

    it('lists the student of a 1:1 class', async () => {
      prismaMock.class.findUnique.mockResolvedValue({
        student: mockAttendance.student,
        group: null,
        attendances: [],
      });
      expect(await service.getForClass('cls1')).toEqual([
        expect.objectContaining({
          status: null,
          student: mockAttendance.student,
        }),
      ]);
    });

    it('throws NotFoundException for unknown class', async () => {
      prismaMock.class.findUnique.mockResolvedValue(null);
      await expect(service.getForClass('bad')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('bulkUpdate', () => {
    it('upserts attendance records and returns updated list', async () => {
      prismaMock.class.findUnique.mockResolvedValue({ id: 'cls1' });
      prismaMock.attendance.upsert.mockResolvedValue(mockAttendance);
      // getForClass called at end
      prismaMock.class.findUnique.mockResolvedValue(mockClass);

      const result = await service.bulkUpdate({
        classId: 'cls1',
        items: [{ studentId: 'stu1', status: AttendanceStatus.PRESENT }],
      });
      expect(result).toHaveLength(1);
    });

    it('throws NotFoundException for unknown class', async () => {
      prismaMock.class.findUnique.mockResolvedValue(null);
      await expect(
        service.bulkUpdate({
          classId: 'bad',
          items: [{ studentId: 'stu1', status: AttendanceStatus.PRESENT }],
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getRecentByGroup', () => {
    it('counts late as present and keeps unmarked classes empty', async () => {
      const at = new Date();
      const cls = (id: string, statuses: AttendanceStatus[]) => ({
        id,
        scheduledAt: at,
        status: 'COMPLETED',
        attendances: statuses.map((status) => ({ status })),
      });
      prismaMock.group.findMany.mockResolvedValue([
        {
          id: 'g1',
          name: 'A',
          classes: [
            cls('new', []),
            cls('old', ['PRESENT', 'LATE', 'ABSENT', 'ABSENT']),
          ],
        },
        { id: 'g2', name: 'B', classes: [] },
      ]);

      const result = await service.getRecentByGroup();

      expect(result).toHaveLength(1);
      expect(result[0].classes.map((c) => [c.id, c.attendanceRate])).toEqual([
        ['old', 50],
        ['new', null],
      ]);
    });
  });

  describe('getStudentStats', () => {
    it('returns overall stats and history', async () => {
      prismaMock.attendance.findMany.mockResolvedValue([
        {
          status: AttendanceStatus.PRESENT,
          markedAt: new Date(),
          class: {
            id: 'cls1',
            title: 'English A1',
            scheduledAt: new Date(),
            group: {
              id: 'grp1',
              name: 'Grupa A',
              language: 'English',
              level: 'A1',
            },
          },
        },
        {
          status: AttendanceStatus.ABSENT,
          markedAt: new Date(),
          class: {
            id: 'cls2',
            title: 'English A1',
            scheduledAt: new Date(),
            group: {
              id: 'grp1',
              name: 'Grupa A',
              language: 'English',
              level: 'A1',
            },
          },
        },
      ]);
      const result = await service.getStudentStats('stu1');
      expect(result.overall.total).toBe(2);
      expect(result.overall.present).toBe(1);
      expect(result.overall.attendanceRate).toBe(50);
      expect(result.byGroup).toHaveLength(1);
    });

    it('returns 0% rate when no attendances', async () => {
      prismaMock.attendance.findMany.mockResolvedValue([]);
      const result = await service.getStudentStats('stu1');
      expect(result.overall.attendanceRate).toBe(0);
    });
  });
});
