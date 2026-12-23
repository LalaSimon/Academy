import { MaterialType } from '@academy/shared';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useRef, useState } from 'react';
import { Link2, Plus, Upload, X } from 'lucide-react';
import { MaterialRows } from './MaterialRows';
import {
  useMaterials,
  useUploadMaterial,
  useCreateLinkMaterial,
  type Material,
} from '@/hooks/useMaterials';

interface Props {
  /** Materials already assigned to this context */
  assigned: Material[];
  /** Called when user wants to remove a material from this context */
  onRemove: (materialId: string) => void;
  /** Called after upload/link-add — parent should assign the new material */
  onAssign: (materialId: string) => void;
  isRemoving?: boolean;
}

function AddLinkInline({ onAdd }: { onAdd: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const createLink = useCreateLinkMaterial();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = await createLink.mutateAsync({ title, url, type: MaterialType.LINK });
    onAdd(m.id);
    setTitle(''); setUrl(''); setOpen(false);
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80">
        <Link2 size={14} /> Dodaj link
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 items-end flex-wrap">
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Tytuł" required
        className="border border-border rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary w-36" />
      <input type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://..." required
        className="border border-border rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary flex-1 min-w-40" />
      <button type="submit" disabled={createLink.isPending}
        className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50">
        {createLink.isPending ? '…' : 'Dodaj'}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-muted-foreground hover:text-muted-foreground"><X size={16} /></button>
    </form>
  );
}

function PickFromLibrary({ onPick, assignedIds }: { onPick: (id: string) => void; assignedIds: Set<string> }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const { data } = useMaterials({ search: debouncedSearch || undefined, limit: 50 });

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <Plus size={14} /> Wybierz z biblioteki
      </button>
    );
  }

  return (
    <div className="border border-border rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">Biblioteka materiałów</span>
        <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-muted-foreground"><X size={14} /></button>
      </div>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Szukaj…"
        className="w-full border border-border rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
      <div className="max-h-48 overflow-y-auto divide-y divide-border">
        {data?.data.map(m => (
          <div key={m.id} className="flex items-center justify-between py-1.5 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm text-foreground truncate">{m.title}</span>
            </div>
            {assignedIds.has(m.id) ? (
              <span className="text-xs text-muted-foreground shrink-0">Już dodany</span>
            ) : (
              <button onClick={() => { onPick(m.id); setOpen(false); }}
                className="text-xs text-primary hover:text-primary/80 shrink-0 font-medium">
                Dodaj
              </button>
            )}
          </div>
        ))}
        {data?.data.length === 0 && <p className="text-xs text-muted-foreground py-2 text-center">Brak wyników</p>}
      </div>
    </div>
  );
}

export function MaterialsPanel({ assigned, onRemove, onAssign, isRemoving }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadMaterial = useUploadMaterial();
  const assignedIds = new Set(assigned.map(m => m.id));

  const handleUpload = async (files: FileList) => {
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', file.name.replace(/\.[^.]+$/, ''));
      // Hook pokazuje błąd; jeden zły plik nie zatrzymuje reszty
      const m = await uploadMaterial.mutateAsync(formData).catch(() => undefined);
      if (m) onAssign(m.id);
    }
  };

  return (
    <div className="space-y-3">
      {assigned.length > 0 ? (
        <MaterialRows materials={assigned} onRemove={(m) => onRemove(m.id)} removeLabel="Odepnij" isRemoving={isRemoving} />
      ) : (
        <p className="text-sm text-muted-foreground">Brak przypisanych materiałów</p>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-3 pt-1">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadMaterial.isPending}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
        >
          <Upload size={14} /> {uploadMaterial.isPending ? 'Wgrywanie…' : 'Wgraj plik'}
        </button>
        <input ref={fileInputRef} type="file" multiple className="hidden"
          onChange={e => e.target.files && handleUpload(e.target.files)} />
        <AddLinkInline onAdd={onAssign} />
        <PickFromLibrary onPick={onAssign} assignedIds={assignedIds} />
      </div>
    </div>
  );
}
