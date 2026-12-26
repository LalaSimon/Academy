import * as Sentry from '@sentry/nestjs';
import type { ErrorEvent } from '@sentry/nestjs';
import { scrubEvent } from '../scrub-event';
import { SentryLogger } from '../sentry-logger';

jest.mock('@sentry/nestjs', () => ({ captureException: jest.fn() }));
const capture = jest.mocked(Sentry.captureException);

const scrub = (value: string) =>
  scrubEvent({ exception: { values: [{ value }] } } as ErrorEvent).exception
    ?.values?.[0].value;

describe('scrubEvent', () => {
  it('drops the query quoted by Prisma and keeps the reason', () => {
    expect(
      scrub(
        '\nInvalid `prisma.user.create()` invocation:\n\n{\n  data: {\n    firstName: "Zofia",\n    email: "zofia@example.com"\n  }\n}\n\nArgument `lastName` is missing.',
      ),
    ).toBe('Argument `lastName` is missing.');
  });

  it('masks email addresses', () => {
    expect(scrub('Cannot deliver to zofia@example.com')).toBe(
      'Cannot deliver to [email]',
    );
  });
});

describe('SentryLogger', () => {
  const logger = new SentryLogger();

  beforeEach(() => {
    capture.mockClear();
    jest.spyOn(process.stderr, 'write').mockReturnValue(true);
    jest.spyOn(process.stdout, 'write').mockReturnValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('reports a caught background error with its reason and stack', () => {
    const stack = 'Error: timeout\n    at run (billing.ts:1:1)';
    logger.error('Billing failed', stack, 'BillingService');

    const [error, hint] = capture.mock.calls[0];
    expect((error as Error).message).toBe('Billing failed: Error: timeout');
    expect((error as Error).stack).toBe(stack);
    expect(hint).toEqual({ tags: { context: 'BillingService' } });
  });

  it('passes an error object through, so Sentry can deduplicate it', () => {
    const error = new Error('cron');
    logger.error(error, 'Scheduler');
    expect(capture.mock.calls[0][0]).toBe(error);
  });

  it.each(['HTTP', 'Exception'])('leaves %s to the filter', (context) => {
    logger.error('GET / 500', context);
    expect(capture).not.toHaveBeenCalled();
  });
});
