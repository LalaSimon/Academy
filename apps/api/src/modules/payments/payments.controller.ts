import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Headers,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { Request } from 'express';
import { Role } from '@prisma/client';
import { PaymentsService } from './payments.service';
import {
  CreatePaymentDto,
  CreateBulkPaymentsDto,
} from './dto/create-payment.dto';
import {
  UpdatePaymentDto,
  UpdatePaymentStatusDto,
} from './dto/update-payment.dto';
import { QueryPaymentsDto } from './dto/query-payments.dto';
import { QueryStatsDto } from './dto/query-stats.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ThrottleCheckout } from '../../common/throttling/throttle.decorators';
import { IsUrl } from 'class-validator';

class CheckoutDto {
  @IsUrl({ require_tld: false })
  returnUrl: string;
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // ── Public: Stripe webhook (must receive raw body) ────────────────────────
  @Post('webhook/stripe')
  @HttpCode(HttpStatus.OK)
  handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') sig: string,
  ) {
    return this.paymentsService.handleStripeWebhook(req.rawBody!, sig);
  }

  // ── Protected routes ──────────────────────────────────────────────────────
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get()
  @Roles(Role.ADMIN, Role.STUDENT, Role.PARENT)
  async findAll(
    @Query() query: QueryPaymentsDto,
    @Req() req: Request & { user: { id: string; role: string } },
  ) {
    if (req.user.role === Role.STUDENT) {
      query.studentId = req.user.id;
    }
    if (req.user.role === Role.PARENT) {
      const childIds = await this.paymentsService.getParentChildIds(
        req.user.id,
      );
      if (!query.studentId || !childIds.includes(query.studentId)) {
        throw new ForbiddenException();
      }
    }
    return this.paymentsService.findAll(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('stats')
  @Roles(Role.ADMIN)
  getStats(@Query() query: QueryStatsDto) {
    return this.paymentsService.getStats(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post()
  @Roles(Role.ADMIN)
  create(@Body() dto: CreatePaymentDto) {
    return this.paymentsService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('bulk')
  @Roles(Role.ADMIN)
  createBulk(@Body() dto: CreateBulkPaymentsDto) {
    return this.paymentsService.createBulk(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('credit/:studentId/refund')
  @Roles(Role.ADMIN)
  refundCredit(@Param('studentId') studentId: string) {
    return this.paymentsService.refundCredit(studentId);
  }

  // TEACHER usunięty: nauczyciel nie ma powodu oglądać finansów szkoły,
  // a lista i tak filtrowała tylko ucznia i rodzica — więc widział wszystko.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get(':id')
  @Roles(Role.ADMIN, Role.STUDENT, Role.PARENT)
  async findOne(
    @Param('id') id: string,
    @Req() req: Request & { user: { id: string; role: string } },
  ) {
    const payment = await this.paymentsService.findOne(id);

    // Lista miała self-check od Fazy 2.1, pojedyncza płatność nie — dało się
    // odczytać cudzą kwotę, opis i dane ucznia, znając `id`.
    if (req.user.role === Role.STUDENT && payment.studentId !== req.user.id) {
      throw new ForbiddenException();
    }
    if (req.user.role === Role.PARENT) {
      const childIds = await this.paymentsService.getParentChildIds(
        req.user.id,
      );
      if (!childIds.includes(payment.studentId)) {
        throw new ForbiddenException();
      }
    }
    return payment;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Patch(':id/status')
  @Roles(Role.ADMIN)
  updateStatus(@Param('id') id: string, @Body() dto: UpdatePaymentStatusDto) {
    return this.paymentsService.updateStatus(id, dto);
  }

  // Każde wywołanie tworzy sesję w API Stripe. Sprawdzenie właściciela nie
  // hamuje pętli po WŁASNEJ płatności — a taka pętla wyczerpuje nasz rate limit
  // u Stripe, czyli realne płatności innych uczniów zaczynają failować.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post(':id/checkout')
  @ThrottleCheckout()
  @Roles(Role.ADMIN, Role.STUDENT, Role.PARENT)
  async checkout(
    @Param('id') id: string,
    @Body() body: CheckoutDto,
    @Req() req: Request & { user: { id: string; role: string } },
  ) {
    if (req.user.role === Role.STUDENT) {
      const payment = await this.paymentsService.findOne(id);
      if (payment.student?.id !== req.user.id) throw new ForbiddenException();
    }
    if (req.user.role === Role.PARENT) {
      const payment = await this.paymentsService.findOne(id);
      const childIds = await this.paymentsService.getParentChildIds(
        req.user.id,
      );
      if (!payment.student?.id || !childIds.includes(payment.student.id)) {
        throw new ForbiddenException();
      }
    }
    return this.paymentsService.createCheckout(id, body.returnUrl);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Patch(':id')
  @Roles(Role.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdatePaymentDto) {
    return this.paymentsService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string) {
    return this.paymentsService.remove(id);
  }
}
