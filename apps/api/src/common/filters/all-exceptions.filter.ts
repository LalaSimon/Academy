import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import * as Sentry from '@sentry/nestjs';
import { Request } from 'express';
import type { RequestUser } from '../access/access-control.service';
import { redactUrl } from '../utils/redact-url';

/**
 * Globalny filtr wyjątków. Loguje pełny stack trace dla błędów 5xx
 * (nieobsłużone wyjątki, błędy serwera) — to jest realnie przydatne
 * przy debugowaniu. Błędy 4xx (klient) pokrywa już access-log middleware.
 *
 * Rozszerza `BaseExceptionFilter` i deleguje do `super.catch()`, dzięki
 * czemu NIE zmienia domyślnego kształtu odpowiedzi błędu — frontend i
 * testy e2e dostają dokładnie to samo co wcześniej.
 */
@Catch()
export class AllExceptionsFilter extends BaseExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const req = host
      .switchToHttp()
      .getRequest<Request & { user?: RequestUser }>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) {
      const message =
        exception instanceof Error ? exception.message : 'Unknown error';
      const stack = exception instanceof Error ? exception.stack : undefined;
      this.logger.error(
        `${req.method} ${redactUrl(req.originalUrl)} → ${status} — ${message}`,
        stack,
      );
    }

    // An HttpException is thrown on purpose: /health would report every 10 seconds.
    if (!(exception instanceof HttpException)) {
      Sentry.captureException(exception, {
        user: req.user && { id: req.user.id },
      });
    }

    super.catch(exception, host);
  }
}
