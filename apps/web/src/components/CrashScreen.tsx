import { Button } from '@/components/ui/button';

/** Shown instead of a blank page when rendering fails. */
export function CrashScreen() {
  return (
    <main role="alert" className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">Coś poszło nie tak</h1>
      <p className="text-muted-foreground">Odśwież stronę. Jeśli to nie pomoże, napisz do szkoły, co było robione tuż przed błędem.</p>
      <Button size="lg" onClick={() => window.location.reload()}>Odśwież stronę</Button>
    </main>
  );
}
