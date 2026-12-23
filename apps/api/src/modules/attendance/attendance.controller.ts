import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  AccessControlService,
  type RequestUser,
} from '../../common/access/access-control.service';
import { AttendanceService } from './attendance.service';
import { BulkUpdateAttendanceDto } from './dto/bulk-update-attendance.dto';

class ClassIdQuery {
  @IsString()
  classId: string;
}

class StudentStatsQuery {
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attendance')
export class AttendanceController {
  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly access: AccessControlService,
  ) {}

  @Get()
  @Roles(Role.ADMIN, Role.TEACHER)
  async getForClass(
    @Query() query: ClassIdQuery,
    @Req() req: Request & { user: RequestUser },
  ) {
    await this.access.assertCanAccessClass(req.user, query.classId);
    return this.attendanceService.getForClass(query.classId);
  }

  /** Przekrój całej szkoły, dlatego wyłącznie dla admina. */
  @Get('recent')
  @Roles(Role.ADMIN)
  getRecentByGroup() {
    return this.attendanceService.getRecentByGroup();
  }

  @Patch('bulk')
  @Roles(Role.ADMIN, Role.TEACHER)
  async bulkUpdate(
    @Body() dto: BulkUpdateAttendanceDto,
    @Req() req: Request & { user: RequestUser },
  ) {
    // ZAPIS: oznaczenie nieobecności wysyła powiadomienie uczniowi i rodzicowi.
    await this.access.assertCanAccessClass(req.user, dto.classId);
    await this.access.assertStudentsInClass(
      dto.classId,
      dto.items.map((i) => i.studentId),
    );
    return this.attendanceService.bulkUpdate(dto);
  }

  @Get('student/:studentId')
  @Roles(Role.ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT)
  async getStudentStats(
    @Req() req: Request & { user: { id: string; role: string } },
    @Param('studentId') studentId: string,
    @Query() query: StudentStatsQuery,
  ) {
    // Wcześniej sprawdzani byli tylko STUDENT i PARENT — rola TEACHER nie była
    // sprawdzana w ogóle, więc dowolny nauczyciel pobierał pełną frekwencję
    // dowolnego ucznia w szkole, także takiego, którego nigdy nie uczył.
    await this.access.assertCanReadStudent(req.user, studentId);
    return this.attendanceService.getStudentStats(studentId, {
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    });
  }
}
