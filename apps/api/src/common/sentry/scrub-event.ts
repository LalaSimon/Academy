import type { ErrorEvent } from '@sentry/nestjs';
import { maskEmails } from '@academy/shared';

/** Prisma quotes the whole query, names included. Only its last line says what failed. */
const PRISMA_QUERY = /\n*Invalid `[^\n]*invocation[\s\S]*\n(?=[^\n]+\s*$)/;

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  for (const exception of event.exception?.values ?? []) {
    exception.value = maskEmails(
      (exception.value ?? '').replace(PRISMA_QUERY, ''),
    );
  }
  return event;
}
