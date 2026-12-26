import { Link } from 'react-router-dom';
import { WeekPlan } from '@/components/public/WeekPlan';
import { buttonVariants } from '@/components/ui/button';
import { getDashboardPath } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth.store';

// Only what the app really does. No offer, prices or reviews until the school provides them.
const STEPS = [
  { title: 'Załóż konto', text: 'Dla siebie albo jako rodzic. Dziecko dostanie własny login, nie potrzebuje adresu email.' },
  { title: 'Ustalimy grupę', text: 'Skontaktujemy się z Tobą, żeby dobrać grupę i terminy albo umówić zajęcia jeden na jeden.' },
  { title: 'Dołącz do zajęć', text: 'Link do spotkania w Google Meet czeka w panelu przy każdych zajęciach.' },
];

const PORTALS = [
  {
    title: 'Uczeń',
    items: ['Plan zajęć i przypomnienie przed każdymi', 'Materiały od lektora w jednym miejscu', 'Historia obecności', 'Płatności z listą zajęć, za które płacisz'],
  },
  {
    title: 'Rodzic',
    items: ['Zajęcia i obecność każdego dziecka', 'Powiadomienie o nieobecności i odwołanych zajęciach', 'Płatności za dzieci, także kartą przez internet', 'Materiały, z których korzysta dziecko'],
  },
];

const FAQ = [
  { q: 'Jak wyglądają zajęcia?', a: 'Spotykacie się na żywo w Google Meet, w grupie albo jeden na jeden. Wystarczy przeglądarka i link z panelu.' },
  { q: 'Za co płacę?', a: 'Za zajęcia grupy w danym miesiącu. Przy płatności widzisz listę zajęć, z których wynika kwota.' },
  { q: 'Co, jeśli szkoła odwoła zajęcia?', a: 'Dostaniesz powiadomienie, a ich koszt zniknie z płatności. Jeśli były już opłacone, obniżą następną.' },
  { q: 'Co, jeśli opuszczę zajęcia?', a: 'Nieobecność nie zmienia kwoty. Materiały z zajęć znajdziesz w panelu.' },
  { q: 'Mam więcej niż jedno dziecko. Potrzebuję kilku kont?', a: 'Nie. Konto pierwszego dziecka utworzysz po rejestracji, kolejne dołączy szkoła. Wszystkie zobaczysz po jednym logowaniu.' },
];

const onDark = 'bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90';
const quiet = 'rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-sidebar-ring';

export default function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const panel = user && <Link to={getDashboardPath(user.role)} className={cn(buttonVariants({ size: 'lg' }), onDark)}>Przejdź do panelu</Link>;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="overflow-hidden bg-sidebar text-sidebar-foreground">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <span className="text-lg font-semibold tracking-tight">Academy</span>
          {!user && <Link to="/login" className={quiet}>Zaloguj się</Link>}
        </header>
        <div className="mx-auto grid max-w-6xl items-end gap-12 px-5 pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-16">
          <div className="lg:self-center lg:pb-16">
            <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">Angielski online, na&nbsp;żywo i&nbsp;według planu.</h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-sidebar-muted">
              Zajęcia w grupie albo jeden na jeden. Terminy, materiały i płatności masz w swoim panelu.
            </p>
            <div className="mt-8">
              {panel || <Link to="/register" className={cn(buttonVariants({ size: 'lg' }), onDark)}>Załóż konto</Link>}
            </div>
          </div>
          <WeekPlan className="rounded-b-none" />
        </div>
      </div>

      <main className="mx-auto max-w-6xl space-y-20 px-5 py-16 sm:space-y-28 sm:py-24">
        <section>
          <h2 className="text-3xl font-semibold tracking-tight">Jak zacząć</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ title, text }, i) => (
              <li key={title} className="border-t-2 border-primary pt-4">
                <h3 className="text-lg font-semibold">{i + 1}. {title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <h2 className="text-3xl font-semibold tracking-tight text-balance">Co masz w panelu</h2>
          <div className="grid gap-10 sm:grid-cols-2">
            {PORTALS.map(({ title, items }) => (
              <div key={title}>
                <h3 className="text-lg font-semibold">{title}</h3>
                <ul className="mt-3 divide-y divide-border border-y border-border">
                  {items.map((item) => <li key={item} className="py-3">{item}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <h2 className="text-3xl font-semibold tracking-tight">Częste pytania</h2>
          <div className="divide-y divide-border border-y border-border">
            {FAQ.map(({ q, a }) => (
              <details key={q}>
                <summary className="cursor-pointer py-4 font-medium outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">{q}</summary>
                <p className="max-w-prose pb-5 leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm">
          <span className="font-semibold">Academy</span>
          <nav aria-label="Stopka" className="flex flex-wrap gap-x-6 gap-y-3">
            <Link to="/regulamin" className="underline-offset-4 hover:underline">Regulamin</Link>
            <Link to="/polityka-prywatnosci" className="underline-offset-4 hover:underline">Polityka prywatności</Link>
            {!user && <Link to="/register" className="underline-offset-4 hover:underline">Załóż konto</Link>}
            {!user && <Link to="/login" className="underline-offset-4 hover:underline">Zaloguj się</Link>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
