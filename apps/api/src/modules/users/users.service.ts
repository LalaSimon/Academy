import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { ClassStatus, PaymentStatus, Prisma, Role } from '@prisma/client';
import { EraseBlocker } from '@academy/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { BillingService } from '../billing/billing.service';
import { ClassCalendarService } from '../google/class-calendar.service';
import { CreateUserDto, ParentDataDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';

const USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  isMinor: true,
  isActive: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private prisma: PrismaService,
    private auth: AuthService,
    private billing: BillingService,
    private calendar: ClassCalendarService,
  ) {}

  async findAll(query: UserQueryDto) {
    const { role, search, isMinor, unassigned, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    // Every condition with its own OR goes here: two on one level overwrite each other
    const and: Prisma.UserWhereInput[] = [];
    if (unassigned)
      and.push({
        OR: [
          {
            role: Role.STUDENT,
            // Former members count as handled, or everyone who left would wait forever
            studentGroups: { none: {} },
            individualClasses: {
              none: { status: { not: ClassStatus.CANCELLED } },
            },
          },
          { role: Role.PARENT, asParent: { none: {} } },
        ],
      });
    // Word by word, so that a full name matches in any order
    for (const contains of search?.split(/\s+/).filter(Boolean) ?? [])
      and.push({
        OR: [
          { firstName: { contains, mode: 'insensitive' } },
          { lastName: { contains, mode: 'insensitive' } },
          { email: { contains, mode: 'insensitive' } },
        ],
      });

    const where: Prisma.UserWhereInput = {
      erasedAt: null,
      ...(role && { role }),
      ...(isMinor !== undefined && { isMinor }),
      ...(unassigned && { isActive: true }),
      AND: and,
    };

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          ...USER_SELECT,
          asStudent: {
            select: {
              consentAt: true,
              parent: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true,
                  phone: true,
                },
              },
            },
          },
          asParent: {
            select: {
              student: {
                select: { id: true, firstName: true, lastName: true },
              },
            },
          },
          studentGroups: {
            where: { isActive: true },
            select: { group: { select: { id: true, name: true } } },
          },
          payments: {
            where: { status: PaymentStatus.OVERDUE },
            select: { amount: true },
          },
        },
        skip,
        take: limit,
        orderBy: unassigned ? { createdAt: 'asc' } : { lastName: 'asc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id, erasedAt: null },
      select: {
        ...USER_SELECT,
        studentGroups: {
          where: { isActive: true },
          select: {
            group: { select: { id: true, name: true, language: true } },
          },
        },
        asParent: {
          select: {
            consentAt: true,
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                isMinor: true,
              },
            },
          },
        },
        asStudent: {
          select: {
            consentAt: true,
            parent: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async create(dto: CreateUserDto) {
    const exists = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (exists) throw new ConflictException('Email already in use');

    const { password, parentData, existingParentId, ...rest } = dto;
    const parent = dto.isMinor
      ? await this.parentFor(dto.email, parentData, existingParentId)
      : undefined;
    const passwordHash = await argon2.hash(password);

    // One write: a child must not be left without the parent it was created with
    const { asStudent, ...student } = await this.prisma.user.create({
      data: {
        ...rest,
        passwordHash,
        asStudent: parent && { create: { parent } },
      },
      select: { ...USER_SELECT, asStudent: { select: { parentId: true } } },
    });

    if (!dto.isMinor) await this.sendConfirmation(student.id);
    else if (parent?.create) await this.sendConfirmation(asStudent[0].parentId);

    return student;
  }

  /** The parent to link to a new child. Throws before anything is created. */
  private async parentFor(
    email: string,
    parentData?: ParentDataDto,
    existingParentId?: string,
  ): Promise<Prisma.UserCreateNestedOneWithoutAsParentInput | undefined> {
    if (existingParentId) {
      const { role } = await this.findOne(existingParentId);
      if (role !== Role.PARENT)
        throw new ConflictException('Wybrane konto nie jest kontem rodzica');
      return { connect: { id: existingParentId } };
    }
    if (!parentData) return undefined;

    if (parentData.email === email)
      throw new ConflictException('Dziecko i rodzic muszą mieć różne e-maile');
    const taken = await this.prisma.user.findUnique({
      where: { email: parentData.email },
      select: { id: true, firstName: true, lastName: true, role: true },
    });
    if (taken?.role === Role.PARENT) {
      const { id, firstName, lastName } = taken;
      // The admin confirms the name: a typo would show the child to a stranger
      throw new ConflictException({
        message: 'PARENT_EXISTS',
        parent: { id, firstName, lastName },
      });
    }
    if (taken)
      throw new ConflictException(
        'Ten e-mail należy do konta, które nie jest kontem rodzica',
      );

    const { password, ...rest } = parentData;
    return {
      create: {
        ...rest,
        passwordHash: await argon2.hash(password),
        role: Role.PARENT,
      },
    };
  }

  /** The account already exists, so a failed mail must not fail the request. */
  private async sendConfirmation(userId: string) {
    try {
      await this.auth.resendVerificationTo(userId);
    } catch (err) {
      this.logger.error(`Confirmation link not sent to ${userId}`, err);
    }
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);
    return this.prisma.user.update({
      where: { id },
      data: dto,
      select: USER_SELECT,
    });
  }

  /**
   * Removes a person's data. The row itself goes only when nothing depends on it;
   * otherwise it stays without personal data, because payments have to be kept
   * for tax and attendance belongs to classes other people took part in.
   */
  async remove(id: string, actorId: string) {
    const { firstName, lastName } = await this.findOne(id);

    const individualIds = await this.billing.withStudentLock(id, async (tx) => {
      const blockers = await this.eraseBlockers(tx, id, actorId);
      if (blockers.length)
        throw new ConflictException({ message: 'ERASE_BLOCKED', blockers });

      await tx.notification.deleteMany({ where: { userId: id } });
      await tx.refreshToken.deleteMany({ where: { userId: id } });
      await tx.parentStudent.deleteMany({ where: { studentId: id } });
      await tx.groupStudent.deleteMany({ where: { studentId: id } });

      const { _count: kept } = await tx.user.findUniqueOrThrow({
        where: { id },
        select: {
          _count: {
            select: {
              payments: true,
              attendances: true,
              individualClasses: true,
              taughtClasses: true,
              teacherGroups: true,
              uploadedMaterials: true,
            },
          },
        },
      });
      if (Object.values(kept).every((n) => n === 0)) {
        await tx.user.delete({ where: { id } });
        return [];
      }

      await tx.user.update({
        where: { id },
        data: {
          email: `erased-${id}@erased.invalid`,
          firstName: 'Usunięta',
          lastName: 'osoba',
          phone: null,
          passwordHash: '',
          isMinor: false,
          isActive: false,
          emailVerified: false,
          emailVerificationToken: null,
          emailVerificationExpiry: null,
          passwordResetToken: null,
          passwordResetExpiry: null,
          erasedAt: new Date(),
        },
      });

      // Free text where staff may have typed the name
      const named = [firstName, lastName].map((name) => ({
        contains: name,
        mode: 'insensitive' as const,
      }));
      const inDescription = named.map((description) => ({ description }));
      await tx.attendance.updateMany({
        where: { studentId: id },
        data: { note: null },
      });
      await tx.class.updateMany({
        where: { studentId: id },
        data: { description: null, cancelReason: null },
      });
      await tx.class.updateMany({
        where: { studentId: id, OR: named.map((title) => ({ title })) },
        data: { title: 'Zajęcia 1:1' },
      });
      await tx.payment.updateMany({
        where: { studentId: id, OR: inDescription },
        data: { description: 'Płatność za zajęcia' },
      });
      await tx.paymentItem.updateMany({
        where: { studentId: id, OR: inDescription },
        data: { description: 'Zajęcia 1:1' },
      });
      const individual = await tx.class.findMany({
        where: { studentId: id, googleEventId: { not: null } },
        select: { id: true },
      });
      return individual.map((c) => c.id);
    });

    // The calendar event repeats the class title and description
    await this.calendar.detach(individualIds);
  }

  private async eraseBlockers(
    tx: Prisma.TransactionClient,
    id: string,
    actorId: string,
  ): Promise<EraseBlocker[]> {
    const [inGroup, leadsGroup, upcoming, unpaid, credit, children] =
      await Promise.all([
        tx.groupStudent.count({ where: { studentId: id, isActive: true } }),
        tx.group.count({ where: { teacherId: id, isActive: true } }),
        tx.class.count({
          where: {
            scheduledAt: { gt: new Date() },
            status: { not: ClassStatus.CANCELLED },
            OR: [
              { studentId: id },
              { teacherId: id },
              { teacherId: null, group: { teacherId: id } },
            ],
          },
        }),
        tx.payment.count({
          where: {
            studentId: id,
            status: { in: [PaymentStatus.PENDING, PaymentStatus.OVERDUE] },
          },
        }),
        tx.paymentItem.count({ where: { studentId: id, paymentId: null } }),
        tx.parentStudent.count({ where: { parentId: id } }),
      ]);
    return [
      ...(id === actorId ? [EraseBlocker.OWN_ACCOUNT] : []),
      ...(inGroup ? [EraseBlocker.IN_GROUP] : []),
      ...(leadsGroup ? [EraseBlocker.LEADS_GROUP] : []),
      ...(upcoming ? [EraseBlocker.UPCOMING_CLASSES] : []),
      ...(unpaid || credit ? [EraseBlocker.UNSETTLED_PAYMENTS] : []),
      ...(children ? [EraseBlocker.HAS_CHILDREN] : []),
    ];
  }

  async getChildIds(parentId: string): Promise<string[]> {
    const links = await this.prisma.parentStudent.findMany({
      where: { parentId },
      select: { studentId: true },
    });
    return links.map((l) => l.studentId);
  }

  async linkParentStudent(parentId: string, studentId: string) {
    await Promise.all([this.findOne(parentId), this.findOne(studentId)]);
    return this.prisma.parentStudent.upsert({
      where: { parentId_studentId: { parentId, studentId } },
      create: { parentId, studentId },
      update: {},
    });
  }

  /** Keeps the first date: agreeing again must not move it. */
  async giveConsent(parentId: string, studentId: string) {
    if (!(await this.getChildIds(parentId)).includes(studentId)) {
      throw new ForbiddenException();
    }
    await this.prisma.parentStudent.updateMany({
      where: { parentId, studentId, consentAt: null },
      data: { consentAt: new Date() },
    });
  }

  async unlinkParentStudent(parentId: string, studentId: string) {
    await this.prisma.parentStudent.delete({
      where: { parentId_studentId: { parentId, studentId } },
    });
  }

  async getTeacherStats(teacherId: string, range?: { from?: Date; to?: Date }) {
    await this.findOne(teacherId);

    const scheduledAtFilter =
      range?.from || range?.to
        ? {
            scheduledAt: {
              ...(range.from && { gte: range.from }),
              ...(range.to && { lte: range.to }),
            },
          }
        : {};

    // Include classes where teacherId is set directly OR inherited from the group
    const classes = await this.prisma.class.findMany({
      where: {
        OR: [
          { teacherId, ...scheduledAtFilter },
          { teacherId: null, group: { teacherId }, ...scheduledAtFilter },
        ],
      },
      select: {
        id: true,
        title: true,
        scheduledAt: true,
        durationMin: true,
        status: true,
        group: {
          select: { id: true, name: true, language: true, level: true },
        },
      },
      orderBy: { scheduledAt: 'desc' },
    });

    const completed = classes.filter((c) => c.status === ClassStatus.COMPLETED);

    // Per-month breakdown
    const monthMap = new Map<
      string,
      {
        year: number;
        month: number;
        total: number;
        completed: number;
        hours: number;
      }
    >();
    for (const c of classes) {
      const d = new Date(c.scheduledAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!monthMap.has(key)) {
        monthMap.set(key, {
          year: d.getFullYear(),
          month: d.getMonth() + 1,
          total: 0,
          completed: 0,
          hours: 0,
        });
      }
      const m = monthMap.get(key)!;
      m.total++;
      if (c.status === ClassStatus.COMPLETED) {
        m.completed++;
        m.hours += c.durationMin / 60;
      }
    }

    // Per-group breakdown
    const groupMap = new Map<
      string,
      {
        group: {
          id: string;
          name: string;
          language: string | null;
          level: string | null;
        };
        total: number;
        completed: number;
        hours: number;
      }
    >();
    for (const c of classes) {
      if (!c.group) continue;
      if (!groupMap.has(c.group.id)) {
        groupMap.set(c.group.id, {
          group: c.group,
          total: 0,
          completed: 0,
          hours: 0,
        });
      }
      const g = groupMap.get(c.group.id)!;
      g.total++;
      if (c.status === ClassStatus.COMPLETED) {
        g.completed++;
        g.hours += c.durationMin / 60;
      }
    }

    const totalHours = completed.reduce(
      (sum, c) => sum + c.durationMin / 60,
      0,
    );

    return {
      overall: {
        total: classes.length,
        completed: completed.length,
        cancelled: classes.filter((c) => c.status === ClassStatus.CANCELLED)
          .length,
        scheduled: classes.filter((c) => c.status === ClassStatus.SCHEDULED)
          .length,
        hours: Math.round(totalHours * 100) / 100,
      },
      byMonth: Array.from(monthMap.values())
        .sort((a, b) =>
          a.year !== b.year ? a.year - b.year : a.month - b.month,
        )
        .map((m) => ({ ...m, hours: Math.round(m.hours * 100) / 100 })),
      byGroup: Array.from(groupMap.values())
        .sort((a, b) => b.completed - a.completed)
        .map((g) => ({ ...g, hours: Math.round(g.hours * 100) / 100 })),
      classes,
    };
  }
}
