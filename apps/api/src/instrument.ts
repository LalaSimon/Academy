import * as Sentry from '@sentry/nestjs';
import { scrubEvent } from './common/sentry/scrub-event';

// Must be imported before everything else in main.ts. No DSN = nothing is sent.
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    // Since v11 everything is collected unless switched off here.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
    maxBreadcrumbs: 0,
    beforeSend: scrubEvent,
  });
}
