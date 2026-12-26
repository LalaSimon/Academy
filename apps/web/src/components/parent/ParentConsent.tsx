import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useGiveConsent } from '@/hooks/useParentProfile';

/** The one wording parents agree to: when setting up the child and when the school did it for them. */
export const CONSENT_TEXT = 'Jestem rodzicem lub opiekunem prawnym dziecka i zgadzam się, żeby miało konto w aplikacji szkoły.';

export function PrivacyLink() {
  return <Link to="/polityka-prywatnosci" target="_blank" className="underline underline-offset-4 hover:text-foreground">Jakie dane dziecka zbieramy</Link>;
}

/** For a child whose account was created by the school, so the parent has not agreed yet. */
export function ConsentRequest({ child }: { child: { id: string; firstName: string; lastName: string } }) {
  const give = useGiveConsent();
  return (
    <section aria-label={`Zgoda: ${child.firstName} ${child.lastName}`} className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border border-border bg-card px-4 py-3 text-sm">
      <div className="max-w-prose space-y-1">
        <p className="font-medium">Szkoła założyła to konto i potrzebuje Twojej zgody</p>
        <p>{CONSENT_TEXT}</p>
        <p className="text-muted-foreground"><PrivacyLink /></p>
      </div>
      <Button disabled={give.isPending} onClick={() => give.mutate(child.id, { onSuccess: () => toast.success('Zgoda zapisana'), onError: () => toast.error('Nie udało się zapisać zgody') })}>Zgadzam się</Button>
    </section>
  );
}
