import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { ClassStatus, PaymentStatus, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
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
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: UserQueryDto) {
    const { role, search, isMinor, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where = {
      ...(role && { role }),
      ...(isMinor !== undefined && { isMinor }),
      ...(search && {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' as const } },
          { lastName: { contains: search, mode: 'insensitive' as const } },
          { email: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          ...USER_SELECT,
          asStudent: {
            select: {
              parent: { select: { id: true, firstName: true, lastName: true } },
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
        orderBy: { lastName: 'asc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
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
            student: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        asStudent: {
          select: {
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
    const passwordHash = await argon2.hash(password);

    const student = await this.prisma.user.create({
      data: { ...rest, passwordHash },
      select: USER_SELECT,
    });

    if (dto.isMinor) {
      if (existingParentId) {
        await this.linkParentStudent(existingParentId, student.id);
      } else if (parentData) {
        await this.createAndLinkParent(parentData, student.id);
      }
    }

    return student;
  }

  private async createAndLinkParent(
    parentData: ParentDataDto,
    studentId: string,
  ) {
    const exists = await this.prisma.user.findUnique({
      where: { email: parentData.email },
    });
    if (exists)
      throw new ConflictException(
        `Email rodzica jest już zajęty: ${parentData.email}`,
      );

    const { password, ...parentRest } = parentData;
    const passwordHash = await argon2.hash(password);
    const parent = await this.prisma.user.create({
      data: { ...parentRest, passwordHash, role: Role.PARENT },
      select: { id: true },
    });
    await this.linkParentStudent(parent.id, studentId);
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);
    return this.prisma.user.update({
      where: { id },
      data: dto,
      select: USER_SELECT,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.user.delete({ where: { id } });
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
