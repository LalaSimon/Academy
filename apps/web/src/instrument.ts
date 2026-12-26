import * as Sentry from '@sentry/react';
import { maskEmails } from '@academy/shared';
import { useAuthStore } from '@/store/auth.store';

const withoutQuery = (url: unknown) => (typeof url === 'string' ? url.split(/[?#]/)[0] : undefined);

// Must be imported before everything else in main.tsx. No DSN = nothing is sent.
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    // Since v11 everything is collected unless switched off here.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    // The API reports its own failures; the rest is a refused form or no internet.
    ignoreErrors: [/Request failed with status code/, /Network Error/],
    // Clicks and console output can hold names. Links from emails hold one-time tokens.
    beforeBreadcrumb: ({ category, timestamp, data }) =>
      category === 'navigation' || category === 'xhr'
        ? {
            category,
            timestamp,
            data: {
              from: withoutQuery(data?.from),
              to: withoutQuery(data?.to),
              method: data?.method,
              url: withoutQuery(data?.url),
              status_code: data?.status_code,
            },
          }
        : null,
    beforeSend: (event) => {
      const id = useAuthStore.getState().user?.id;
      event.user = id ? { id } : undefined;
      event.request = { url: withoutQuery(event.request?.url) };
      for (const exception of event.exception?.values ?? []) {
        exception.value = maskEmails(exception.value ?? '');
      }
      return event;
    },
  });
}
