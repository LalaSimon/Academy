import { ConsoleLogger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';

/** Failed requests: the exception filter reports them with the original error. */
const REPORTED_ELSEWHERE = ['HTTP', 'Exception'];

/**
 * Billing, reminders and Google catch their errors and only log them, so
 * without this a failure in the background would never reach Sentry.
 */
export class SentryLogger extends ConsoleLogger {
  // Nest appends the context as the last argument: (message, stack?, context).
  error(message: unknown, ...rest: unknown[]): void {
    super.error(message, ...(rest as [string?, string?]));

    const context = rest.at(-1);
    if (REPORTED_ELSEWHERE.includes(context as string)) return;

    let error = message;
    if (!(message instanceof Error)) {
      const stack = rest.length > 1 ? rest[0] : undefined;
      error = new Error(String(message));
      if (typeof stack === 'string') {
        const reason = stack.split('\n    at ')[0];
        (error as Error).message += `: ${reason}`;
        (error as Error).stack = stack;
      }
    }
    Sentry.captureException(error, { tags: { context: String(context) } });
  }
}
