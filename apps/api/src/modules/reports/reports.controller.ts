import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ThrottleReport } from '../../common/throttling/throttle.decorators';
import { ReportsService, GeneratedReport } from './reports.service';
import { ReportPaymentsDto } from './dto/report-payments.dto';
import { ReportAttendanceDto } from './dto/report-attendance.dto';
import { ReportStudentsDto } from './dto/report-students.dto';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Każdy raport buduje cały skoroszyt w pamięci. Rola ADMIN jest zaufana, ale
// przejęta sesja albo pomyłka w pętli skryptu kładzie proces — limit na poziomie
// kontrolera obejmuje wszystkie trzy trasy naraz.
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@ThrottleReport()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('payments')
  async payments(@Query() query: ReportPaymentsDto, @Res() res: Response) {
    const report = await this.reportsService.paymentsReport(query);
    await this.send(res, report);
  }

  @Get('attendance')
  async attendance(@Query() query: ReportAttendanceDto, @Res() res: Response) {
    const report = await this.reportsService.attendanceReport(query);
    await this.send(res, report);
  }

  @Get('students')
  async students(@Query() query: ReportStudentsDto, @Res() res: Response) {
    const report = await this.reportsService.studentsReport(query);
    await this.send(res, report);
  }

  // No id to pass: whose data it is comes only from the token.
  @Get('my-data')
  @Roles(Role.ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT)
  async myData(
    @Req() req: Request & { user: { id: string } },
    @Res() res: Response,
  ) {
    await this.send(res, await this.reportsService.myDataReport(req.user.id));
  }

  private async send(res: Response, report: GeneratedReport): Promise<void> {
    res.setHeader('Content-Type', XLSX_MIME);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${report.filename}"`,
    );
    await report.workbook.xlsx.write(res);
    res.end();
  }
}
