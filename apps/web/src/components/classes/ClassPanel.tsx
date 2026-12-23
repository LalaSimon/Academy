import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Video } from 'lucide-react';
import { toast } from 'sonner';
import { AttendanceForm } from '@/components/attendance/AttendanceForm';
import { ClassFormModal } from '@/components/classes/ClassFormModal';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import { useUpdateClassStatus, type Class } from '@/hooks/useClasses';
import { useNow } from '@/hooks/useNow';
import { classEnd, classStart, classState, classTeacher, formatTime, fullName } from '@/lib/classes';
import { safeExternalUrl } from '@/lib/utils';

interface Props {
  cls: Class;
  onClose: () => void;
}

/** Szczegóły zajęć obok planu: spotkanie, zmiany i obecność bez opuszczania strony. */
export function ClassPanel({ cls, onClose }: Props) {
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [markEarly, setMarkEarly] = useState(false);
  const [reason, setReason] = useState('');
  const updateStatus = useUpdateClassStatus();

  const state = classState(cls, now);
  const start = classStart(cls);
  const meetUrl = cls.meetLink ? safeExternalUrl(cls.meetLink) : undefined;
  const day = start.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
  const isPast = state === 'done' || state === 'unmarked';

  const setStatus = (status: 'COMPLETED' | 'CANCELLED', message: string) =>
    updateStatus.mutate(
      { id: cls.id, status, cancelReason: status === 'CANCELLED' ? reason.trim() || undefined : undefined },
      {
        onSuccess: () => {
          setCancelling(false);
          toast.success(message);
        },
        onError: () => toast.error('Nie udało się zmienić zajęć'),
      },
    );

  return (
    <Sheet
      open
      onClose={onClose}
      title={cls.title}
      description={`${day.charAt(0).toUpperCase()}${day.slice(1)}, ${formatTime(start)}–${formatTime(classEnd(cls))}, prowadzi ${fullName(classTeacher(cls))}`}
    >
      {state === 'cancelled' ? (
        <p className="rounded-md bg-muted px-3 py-2 text-sm">
          Zajęcia odwołane{cls.cancelReason ? `: ${cls.cancelReason}` : '.'}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {meetUrl && !isPast && (
              <a href={meetUrl} target="_blank" rel="noreferrer" className={buttonVariants()}>
                <Video /> Dołącz do Meet
              </a>
            )}
            {isPast && cls.status !== 'COMPLETED' && (
              <Button
                variant="outline"
                disabled={updateStatus.isPending}
                onClick={() => setStatus('COMPLETED', 'Zajęcia oznaczone jako zakończone')}
              >
                Oznacz jako zakończone
              </Button>
            )}
            <Button variant="outline" onClick={() => setEditing(true)}>{isPast ? 'Edytuj' : 'Przełóż'}</Button>
            {!isPast && !cancelling && <Button variant="outline" onClick={() => setCancelling(true)}>Odwołaj</Button>}
          </div>

          {cancelling && (
            <form
              className="mt-4 space-y-3 rounded-md border border-border p-4"
              onSubmit={(e) => {
                e.preventDefault();
                setStatus('CANCELLED', 'Zajęcia odwołane');
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="cancel-reason">Powód (niewymagany)</Label>
                <Input id="cancel-reason" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="np. choroba lektora" />
              </div>
              <p className="text-sm text-muted-foreground">Uczniowie dostaną powiadomienie o odwołaniu.</p>
              <div className="flex gap-2">
                <Button type="submit" variant="destructive" disabled={updateStatus.isPending}>Odwołaj zajęcia</Button>
                <Button type="button" variant="ghost" onClick={() => setCancelling(false)}>Wróć</Button>
              </div>
            </form>
          )}

          <h3 className="mt-7 mb-3 font-semibold">Obecność</h3>
          {state === 'upcoming' && !markEarly ? (
            <>
              <p className="mb-3 text-sm text-muted-foreground">Zajęcia jeszcze się nie zaczęły.</p>
              <Button variant="outline" onClick={() => setMarkEarly(true)}>Zaznacz wcześniej</Button>
            </>
          ) : (
            <AttendanceForm classId={cls.id} />
          )}
        </>
      )}

      {cls.group && (
        <p className="mt-7 text-sm">
          <Link to={`/admin/groups/${cls.group.id}`} className="text-primary underline-offset-4 hover:underline">
            Otwórz grupę {cls.group.name}
          </Link>
        </p>
      )}

      {editing && <ClassFormModal open onClose={() => setEditing(false)} editClass={cls} />}
    </Sheet>
  );
}
