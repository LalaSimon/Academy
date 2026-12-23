import { Video } from 'lucide-react';
import { ClassStatus } from '@academy/shared';
import { MaterialRows } from '@/components/materials/MaterialRows';
import { buttonVariants } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import type { Class } from '@/hooks/useClasses';
import { useClassesMaterials } from '@/hooks/useMaterials';
import { classEnd, classStart, classTeacher, formatTime, fullName } from '@/lib/classes';
import { safeExternalUrl } from '@/lib/utils';

/** Szczegóły zajęć dla ucznia i rodzica: spotkanie, opis i materiały, bez edycji. */
export function LearnerClassSheet({ cls, onClose }: { cls: Class; onClose: () => void }) {
  const { data } = useClassesMaterials([cls.id]);
  const materials = data?.[cls.id] ?? [];
  const start = classStart(cls);
  const meetUrl = cls.meetLink ? safeExternalUrl(cls.meetLink) : undefined;
  const day = start.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Sheet
      open
      onClose={onClose}
      title={cls.title}
      description={`${day.charAt(0).toUpperCase()}${day.slice(1)}, ${formatTime(start)}–${formatTime(classEnd(cls))}, prowadzi ${fullName(classTeacher(cls))}`}
    >
      {cls.status === ClassStatus.CANCELLED && (
        <p className="mb-5 rounded-md bg-muted px-3 py-2 text-sm">Zajęcia odwołane{cls.cancelReason ? `: ${cls.cancelReason}` : '.'}</p>
      )}
      {cls.status !== ClassStatus.CANCELLED && classEnd(cls) > new Date() && (
        meetUrl
          ? <a href={meetUrl} target="_blank" rel="noreferrer" className={buttonVariants()}><Video /> Dołącz do zajęć</a>
          : <p className="text-sm text-muted-foreground">Szkoła nie dodała jeszcze linku do spotkania.</p>
      )}
      {cls.description && <p className="mt-5 text-sm">{cls.description}</p>}
      <h3 className="mt-7 mb-3 font-semibold">Materiały na te zajęcia</h3>
      {materials.length > 0 ? <MaterialRows materials={materials} /> : <p className="text-sm text-muted-foreground">Nauczyciel nie dodał materiałów do tych zajęć.</p>}
    </Sheet>
  );
}
