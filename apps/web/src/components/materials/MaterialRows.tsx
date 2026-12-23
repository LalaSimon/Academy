import { MATERIAL_TYPE_LABEL, type MaterialType } from '@academy/shared';
import { File, FileText, Image, Link2, Music, Trash2, Video, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/section';
import type { Material } from '@/hooks/useMaterials';
import { openMaterial } from '@/lib/materials';

const ICON: Record<MaterialType, LucideIcon> = { PDF: FileText, VIDEO: Video, AUDIO: Music, IMAGE: Image, LINK: Link2, OTHER: File };

interface Props {
  materials: Material[];
  showUploader?: boolean;
  onRemove?: (material: Material) => void;
  removeLabel?: string;
  isRemoving?: boolean;
}

/** Materiały do otwarcia: cały wiersz jest przyciskiem, usuwanie osobno. */
export function MaterialRows({ materials, showUploader, onRemove, removeLabel = 'Usuń', isRemoving }: Props) {
  return (
    <RowList>
      {materials.map((m) => {
        const Icon = ICON[m.type];
        return (
          <div key={m.id} className="flex items-center hover:bg-muted/50">
            <button
              type="button"
              onClick={() => openMaterial(m).catch(() => toast.error('Nie udało się pobrać pliku'))}
              className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left text-sm outline-none focus-visible:bg-muted"
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-label={MATERIAL_TYPE_LABEL[m.type]} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{m.title}</span>
                {m.description && <span className="block truncate text-muted-foreground">{m.description}</span>}
              </span>
              {showUploader && <span className="hidden shrink-0 text-muted-foreground sm:block">{m.uploader.firstName} {m.uploader.lastName}</span>}
              <span className="w-20 shrink-0 text-right text-muted-foreground tabular-nums">{new Date(m.createdAt).toLocaleDateString('pl-PL')}</span>
            </button>
            {onRemove && (
              <Button variant="ghost" size="icon" className="mr-2" disabled={isRemoving} aria-label={`${removeLabel}: ${m.title}`} title={removeLabel} onClick={() => onRemove(m)}>
                <Trash2 />
              </Button>
            )}
          </div>
        );
      })}
    </RowList>
  );
}
