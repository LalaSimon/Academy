import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { COMPANY, LEGAL_EFFECTIVE_FROM } from '@/lib/company';

/** Information only the school has. Replace with plain text once known. */
export function Gap({ children }: { children: ReactNode }) {
  return <mark className="rounded-sm bg-warning-subtle px-1 text-warning">[do uzupełnienia: {children}]</mark>;
}

const COMPANY_LABEL: Record<keyof typeof COMPANY, string> = {
  name: 'nazwa firmy',
  address: 'adres',
  taxId: 'NIP',
  registry: 'numer wpisu do CEIDG lub KRS',
  email: 'e-mail kontaktowy',
  phone: 'telefon',
};

export function Company({ field }: { field: keyof typeof COMPANY }) {
  return COMPANY[field] ?? <Gap>{COMPANY_LABEL[field]}</Gap>;
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  // The links here sit in footers; the router keeps the old scroll position.
  useEffect(() => window.scrollTo(0, 0), []);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto max-w-3xl px-5 py-5">
          <Link to="/" className="text-lg font-semibold tracking-tight">Academy</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-12 leading-relaxed wrap-break-word">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {LEGAL_EFFECTIVE_FROM ? (
          <p className="mt-3 text-muted-foreground">Obowiązuje od {LEGAL_EFFECTIVE_FROM}</p>
        ) : (
          <p role="note" className="mt-5 rounded-lg bg-warning-subtle px-4 py-3 text-warning">
            <b>Projekt, jeszcze nie obowiązuje.</b> Czeka na dane szkoły i sprawdzenie przez prawnika.
          </p>
        )}
        <div className="mt-10 space-y-10">{children}</div>
      </main>
    </div>
  );
}
