import { useRef, useState, type FormEvent } from 'react';
import { Link2, Upload } from 'lucide-react';
import { MATERIAL_TYPE_LABEL, MAX_UPLOAD_MB, MaterialType } from '@academy/shared';
import { MaterialRows } from '@/components/materials/MaterialRows';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useCreateLinkMaterial, useDeleteMaterial, useMaterials, useUploadMaterial } from '@/hooks/useMaterials';
import { cn } from '@/lib/utils';

const LIMIT = 20;
const ALL = 'ALL';

function LinkDialog({ onClose }: { onClose: () => void }) {
  const createLink = useCreateLinkMaterial();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    createLink.mutate({ title: text('title'), url: text('url'), description: text('description') || undefined, type: MaterialType.LINK }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Dodaj link</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="link-title">Tytuł</Label><Input id="link-title" name="title" required /></div>
          <div className="space-y-1.5"><Label htmlFor="link-url">Adres</Label><Input id="link-url" name="url" type="url" placeholder="https://" required /></div>
          <div className="space-y-1.5"><Label htmlFor="link-description">Opis (opcjonalnie)</Label><Input id="link-description" name="description" /></div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Anuluj</Button>
            <Button type="submit" disabled={createLink.isPending}>Dodaj link</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Biblioteka szkoły. Do grup i zajęć materiały przypina się na ich stronach. */
export default function MaterialsPage() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState<MaterialType | typeof ALL>(ALL);
  const [page, setPage] = useState(1);
  const [addingLink, setAddingLink] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const debouncedSearch = useDebouncedValue(search.trim());
  const { data, isLoading, isError } = useMaterials({ search: debouncedSearch || undefined, type: type === ALL ? undefined : type, page, limit: LIMIT });
  const upload = useUploadMaterial();
  const remove = useDeleteMaterial();

  const uploadAll = async (files: File[]) => {
    for (const file of files) {
      const form = new FormData();
      form.append('file', file);
      form.append('title', file.name.replace(/\.[^.]+$/, ''));
      // Hook pokazuje błąd; jeden zły plik nie zatrzymuje reszty
      await upload.mutateAsync(form).catch(() => undefined);
    }
  };

  return (
    <div
      className={cn('min-h-[70dvh] space-y-5 rounded-lg', dragOver && 'outline-2 outline-offset-8 outline-primary outline-dashed')}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false); }}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); void uploadAll([...e.dataTransfer.files]); }}
    >
      <PageHeader title="Materiały" meta={<span>Pliki do {MAX_UPLOAD_MB} MB można też przeciągnąć na tę stronę</span>}>
        <Button variant="outline" onClick={() => setAddingLink(true)}><Link2 /> Dodaj link</Button>
        <Button disabled={upload.isPending} onClick={() => fileInput.current?.click()}><Upload /> {upload.isPending ? 'Wgrywanie…' : 'Wgraj plik'}</Button>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; void uploadAll(files); }}
        />
      </PageHeader>

      <div className="flex flex-wrap gap-3">
        <Input type="search" aria-label="Szukaj materiałów" placeholder="Szukaj materiału…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="max-w-sm" />
        <Select value={type} onValueChange={(v: string | null) => { if (v) { setType(v as MaterialType | typeof ALL); setPage(1); } }}>
          <SelectTrigger aria-label="Rodzaj" className="w-44"><SelectValue>{(v: string) => MATERIAL_TYPE_LABEL[v as MaterialType] ?? 'Wszystkie rodzaje'}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Wszystkie rodzaje</SelectItem>
            {Object.entries(MATERIAL_TYPE_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isError && <p role="alert" className="text-sm text-destructive">Nie udało się pobrać materiałów.</p>}
      {isLoading && <p className="text-sm text-muted-foreground">Ładowanie…</p>}
      {data?.data.length === 0 && <EmptyState>{debouncedSearch || type !== ALL ? 'Nic nie pasuje do wyszukiwania.' : 'Biblioteka jest pusta. Wgraj pierwszy plik.'}</EmptyState>}
      {!!data?.data.length && (
        <MaterialRows
          showUploader
          materials={data.data}
          isRemoving={remove.isPending}
          onRemove={(m) => { if (confirm(`Usunąć „${m.title}”? Zniknie też z grup i zajęć.`)) remove.mutate(m.id); }}
        />
      )}
      {data && <Pagination page={page} limit={LIMIT} total={data.total} onChange={setPage} />}
      {addingLink && <LinkDialog onClose={() => setAddingLink(false)} />}
    </div>
  );
}
