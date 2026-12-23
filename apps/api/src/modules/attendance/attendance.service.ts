import { Injectable, NotFoundException } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BulkUpdateAttendanceDto } from './dto/bulk-update-attendance.dto';
import { NotificationsService } from '../notifications/notifications.service';

const STUDENT_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

const ATTENDANCE_SELECT = {
  id: true,
  status: true,
  note: true,
  markedAt: true,
  student: { select: STUDENT_SELECT },
} as const;

const RECENT_CLASSES = 6;

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  /**
   * Lista obecności razem z uczniami jeszcze niezaznaczonymi (`status: null`).
   * Odczyt niczego nie zapisuje: wcześniej samo otwarcie listy tworzyło wpisy
   * z domyślnym ABSENT i zaniżało frekwencję całej grupy.
   */
  async getForClass(classId: string) {
    const cls = await this.prisma.class.findUnique({
      where: { id: classId },
      select: {
        student: { select: STUDENT_SELECT },
        group: {
          select: {
            students: {
              where: { isActive: true },
              select: { student: { select: STUDENT_SELECT } },
            },
          },
        },
        attendances: { select: ATTENDANCE_SELECT },
      },
    });
    if (!cls) throw new NotFoundException(`Class ${classId} not found`);

    const marked = new Set(cls.attendances.map((a) => a.student.id));
    const expected = [
      ...(cls.student ? [cls.student] : []),
      ...(cls.group?.students ?? []).map((gs) => gs.student),
    ];

    return [
      ...cls.attendances,
      ...expected
        .filter((student) => !marked.has(student.id))
        .map((student) => ({
          id: null,
          status: null,
          note: null,
          markedAt: null,
          student,
        })),
    ].sort((a, b) =>
      (a.student.lastName ?? '').localeCompare(b.student.lastName ?? '', 'pl'),
    );
  }

  /** Frekwencja aktywnych grup na ostatnich zajęciach, od najstarszych. */
  async getRecentByGroup() {
    const groups = await this.prisma.group.findMany({
      where: { isActive: true, classes: { some: {} } },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        classes: {
          where: { scheduledAt: { lt: new Date() } },
          orderBy: { scheduledAt: 'desc' },
          take: RECENT_CLASSES,
          select: {
            id: true,
            scheduledAt: true,
            status: true,
            attendances: { select: { status: true } },
          },
        },
      },
    });

    return groups
      .filter((g) => g.classes.length > 0)
      .map(({ classes, ...group }) => ({
        ...group,
        classes: classes
          .map(({ attendances, ...cls }) => ({
            ...cls,
            attendanceRate: attendances.length
              ? Math.round(
                  (attendances.filter(
                    (a) =>
                      a.status === AttendanceStatus.PRESENT ||
                      a.status === AttendanceStatus.LATE,
                  ).length /
                    attendances.length) *
                    100,
                )
              : null,
          }))
          .reverse(),
      }));
  }

  async bulkUpdate(dto: BulkUpdateAttendanceDto) {
    const cls = await this.prisma.class.findUnique({
      where: { id: dto.classId },
      select: { id: true, title: true, scheduledAt: true },
    });
    if (!cls) throw new NotFoundException(`Class ${dto.classId} not found`);

    await this.prisma.$transaction(
      dto.items.map((item) =>
        this.prisma.attendance.upsert({
          where: {
            classId_studentId: {
              classId: dto.classId,
              studentId: item.studentId,
            },
          },
          create: {
            classId: dto.classId,
            studentId: item.studentId,
            status: item.status,
            note: item.note,
            markedAt: new Date(),
          },
          update: {
            status: item.status,
            note: item.note,
            markedAt: new Date(),
            // Reset flagi powiadomienia gdy uczeń przestaje być nieobecny
            // → kolejna nieobecność wyśle maila ponownie
            ...(item.status !== AttendanceStatus.ABSENT && {
              absenceNotifiedAt: null,
            }),
          },
          select: ATTENDANCE_SELECT,
        }),
      ),
    );

    await this.notifyNewAbsences(cls, dto);

    return this.getForClass(dto.classId);
  }

  /** Wysyła powiadomienie o nieobecności tylko dla nowo oznaczonych ABSENT (idempotentnie). */
  private async notifyNewAbsences(
    cls: { title: string; scheduledAt: Date },
    dto: BulkUpdateAttendanceDto,
  ) {
    const absentIds = dto.items
      .filter((i) => i.status === AttendanceStatus.ABSENT)
      .map((i) => i.studentId);
    if (absentIds.length === 0) return;

    const toNotify = await this.prisma.attendance.findMany({
      where: {
        classId: dto.classId,
        status: AttendanceStatus.ABSENT,
        absenceNotifiedAt: null,
        studentId: { in: absentIds },
      },
      select: { id: true, studentId: true },
    });
    if (toNotify.length === 0) return;

    for (const a of toNotify) {
      await this.notifications.notifyAbsence(a.studentId, {
        title: cls.title,
        scheduledAt: cls.scheduledAt,
      });
    }

    await this.prisma.attendance.updateMany({
      where: { id: { in: toNotify.map((a) => a.id) } },
      data: { absenceNotifiedAt: new Date() },
    });
  }

  async getStudentStats(studentId: string, range?: { from?: Date; to?: Date }) {
    const dateFilter =
      range?.from || range?.to
        ? {
            class: {
              scheduledAt: {
                ...(range.from && { gte: range.from }),
                ...(range.to && { lte: range.to }),
              },
            },
          }
        : {};

    const [attendances, memberships] = await Promise.all([
      this.prisma.attendance.findMany({
        where: { studentId, ...dateFilter },
        select: {
          status: true,
          markedAt: true,
          class: {
            select: {
              id: true,
              title: true,
              scheduledAt: true,
              group: {
                select: { id: true, name: true, language: true, level: true },
              },
            },
          },
        },
        orderBy: { class: { scheduledAt: 'desc' } },
      }),
      this.prisma.groupStudent.findMany({
        where: { studentId, isActive: true },
        select: {
          group: {
            select: { id: true, name: true, language: true, level: true },
          },
        },
      }),
    ]);

    type GroupEntry = {
      group: {
        id: string;
        name: string;
        language: string | null;
        level: string | null;
      };
      total: number;
      present: number;
      late: number;
      absent: number;
      excused: number;
    };

    const groupMap = new Map<string, GroupEntry>();

    // Seed with all groups only when no date filter is active
    const seedAll = !range?.from && !range?.to;
    for (const m of memberships) {
      if (!seedAll) continue;
      groupMap.set(m.group.id, {
        group: m.group,
        total: 0,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
      });
    }

    for (const a of attendances) {
      const g = a.class.group;
      if (!g) continue;
      if (!groupMap.has(g.id)) {
        groupMap.set(g.id, {
          group: g,
          total: 0,
          present: 0,
          late: 0,
          absent: 0,
          excused: 0,
        });
      }
      const entry = groupMap.get(g.id)!;
      entry.total++;
      if (a.status === AttendanceStatus.PRESENT) entry.present++;
      else if (a.status === AttendanceStatus.LATE) entry.late++;
      else if (a.status === AttendanceStatus.ABSENT) entry.absent++;
      else if (a.status === AttendanceStatus.EXCUSED) entry.excused++;
    }

    const total = attendances.length;
    const present = attendances.filter(
      (a) => a.status === AttendanceStatus.PRESENT,
    ).length;
    const late = attendances.filter(
      (a) => a.status === AttendanceStatus.LATE,
    ).length;

    return {
      overall: {
        total,
        present,
        late,
        absent: attendances.filter((a) => a.status === AttendanceStatus.ABSENT)
          .length,
        excused: attendances.filter(
          (a) => a.status === AttendanceStatus.EXCUSED,
        ).length,
        attendanceRate:
          total > 0 ? Math.round(((present + late) / total) * 100) : 0,
      },
      byGroup: Array.from(groupMap.values()).map((entry) => ({
        ...entry,
        attendanceRate:
          entry.total > 0
            ? Math.round(((entry.present + entry.late) / entry.total) * 100)
            : 0,
      })),
      history: attendances,
    };
  }

  async getParentChildIds(parentId: string): Promise<string[]> {
    const links = await this.prisma.parentStudent.findMany({
      where: { parentId },
      select: { studentId: true },
    });
    return links.map((l) => l.studentId);
  }
}
