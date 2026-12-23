import { useState, type ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';
import { MIN_DAYS_TO_PAY, PAYMENT_DUE_DAY, PAYMENT_REMINDER_DAYS, PAYMENT_STATUS_LABEL } from '@academy/shared';
import { Sheet } from '@/components/ui/sheet';

// Describes `apps/api/src/modules/billing/billing.plan.ts`: change both together.
const RULES: { title: string; items: ReactNode[] }[] = [
  {
    title: 'Kiedy powstaje płatność',
    items: [
      <><b>Zajęcia ze stałego terminu grupy:</b> jedna płatność na ucznia, grupę i miesiąc. Powstaje w nocy z ostatniego na pierwszy dzień miesiąca.</>,
      <><b>Zajęcia dodane ręcznie,</b> także 1:1: osobna płatność dla każdego uczestnika, od razu po dodaniu.</>,
      <>Kwota to suma cen zajęć. Zajęcia bez ceny nie są naliczane.</>,
      <>Każda zmiana w kalendarzu lub w składzie grupy od razu przelicza płatności, a co noc system sprawdza wszystko jeszcze raz.</>,
    ],
  },
  {
    title: 'Termin zapłaty',
    items: [
      <>Płatność za miesiąc: do {PAYMENT_DUE_DAY}. dnia miesiąca, ale zawsze co najmniej {MIN_DAYS_TO_PAY} dni od wystawienia.</>,
      <>Zajęcia dodane ręcznie: {MIN_DAYS_TO_PAY} dni.</>,
      <>Przypomnienie wychodzi rano, gdy do końca terminu zostają mniej niż {PAYMENT_REMINDER_DAYS} dni. Przy terminie {PAYMENT_DUE_DAY}. jest to {PAYMENT_DUE_DAY - PAYMENT_REMINDER_DAYS + 1}. dzień miesiąca. Po terminie status zmienia się na „{PAYMENT_STATUS_LABEL.OVERDUE}”.</>,
    ],
  },
  {
    title: 'Zapisanie i wypisanie ucznia',
    items: [
      <>Uczeń płaci za zajęcia od dnia zapisu. Przy zapisie możesz wybrać inną datę, np. po zajęciach próbnych.</>,
      <>Po wypisaniu znikają nieopłacone przyszłe zajęcia. Naliczone zajęcia, które już się odbyły, zostają do zapłaty.</>,
      <>Opłacone przyszłe zajęcia przechodzą do odliczenia od następnej płatności.</>,
    ],
  },
  {
    title: 'Zmiany w zajęciach',
    items: [
      <><b>Odwołane, nieopłacone:</b> kwota od razu maleje.</>,
      <><b>Odwołane, opłacone:</b> ich cena obniża następną płatność.</>,
      <><b>Nowe zajęcia ze stałego terminu w trwającym miesiącu:</b> dochodzą do płatności za ten miesiąc. Jeśli jest już opłacona, po terminie albo tuż przed nim (mniej niż {PAYMENT_REMINDER_DAYS} dni), powstaje osobna dopłata.</>,
      <><b>Zmiana ceny zajęć:</b> nieopłacona płatność się przelicza. Przy opłaconej różnica trafia do odliczenia albo do dopłaty.</>,
      <><b>Nieobecność ucznia</b> nie zmienia kwoty.</>,
    ],
  },
  {
    title: 'Odliczenia i zwroty',
    items: [
      <>Kwota do odliczenia jest w profilu ucznia, w zakładce Płatności, razem z powodem. Widzą ją też uczeń i rodzic.</>,
      <>Jeśli oddajesz pieniądze, np. przelewem, kliknij tam „Zapisz zwrot”. Aplikacja sama nie wysyła pieniędzy.</>,
    ],
  },
  {
    title: 'Czego system nie zmienia',
    items: [
      <>Opłaconych płatności. Każda różnica trafia do następnej.</>,
      <>Płatności dodanych ręcznie i tych sprzed włączenia naliczania z zajęć. Nie mają one listy „Z czego wynika kwota”.</>,
      <>Płatności ze statusem „{PAYMENT_STATUS_LABEL.CANCELLED}” lub „{PAYMENT_STATUS_LABEL.REFUNDED}”. Za te same zajęcia nie wystawi drugiej. Dlatego zbędną płatność za zajęcia anuluj, zamiast usuwać.</>,
    ],
  },
];

/** The billing rules in plain words, for the admin. */
export function BillingHelp() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground hover:underline">
        <CircleHelp className="size-4" aria-hidden /> Jak działa naliczanie?
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Jak działa naliczanie" description="Płatności wynikają z kalendarza. Nie trzeba ich wystawiać ręcznie.">
        <div className="space-y-6 text-sm leading-relaxed">
          <p className="rounded-lg bg-muted px-4 py-3">
            <b>Przykład:</b> w styczniu grupa ma 4 zajęcia po 50 zł, więc uczeń dostaje płatność na 200 zł. Płaci, a potem szkoła odwołuje jedne zajęcia. Jeśli w lutym też są 4 zajęcia, zapłaci 150 zł.
          </p>
          {RULES.map(({ title, items }) => (
            <section key={title}>
              <h3 className="mb-2 text-base font-semibold">{title}</h3>
              <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
                {items.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </section>
          ))}
        </div>
      </Sheet>
    </>
  );
}
