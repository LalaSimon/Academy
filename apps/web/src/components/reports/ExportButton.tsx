import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGroups } from '@/hooks/useGroups';
import { useReportDownload, type ReportType } from '@/hooks/useReports';

const TITLES: Record<ReportType, string> = {
  payments: 'Eksport płatności',
  attendance: 'Eksport frekwencji',
  students: 'Eksport listy osób',
};

interface Props {
  type: ReportType;
  /** Filtry już ustawione na liście, z której eksportujemy. */
  params?: Record<string, string | undefined>;
  label?: string;
}

/** Eksport do Excela przy liście, której dotyczy, zamiast osobnej strony z raportami. */
export function ExportButton({ type, params, label = 'Eksport' }: Props) {
  const { download, loading } = useReportDownload();
  const [open, setOpen] = useState(false);
  const [groupId, setGroupId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data: groups } = useGroups({ limit: 100 });

  // Lista osób nie ma okresu ani grupy, więc nie ma o co pytać
  if (type === 'students') {
    return (
      <Button variant="outline" disabled={!!loading} onClick={() => void download(type, params ?? {})}>
        <Download /> {loading ? 'Przygotowuję…' : label}
      </Button>
    );
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}><Download /> {label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{TITLES[type]}</DialogTitle></DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void download(type, { ...params, groupId, from, to }).then(() => setOpen(false));
            }}
          >
            <div className="space-y-1.5">
              <Label>Grupa</Label>
              <Select value={groupId} onValueChange={(v: string | null) => setGroupId(v ?? '')}>
                <SelectTrigger className="w-full">
                  <SelectValue>{(v: string) => groups?.data.find((g) => g.id === v)?.name ?? 'Wszystkie'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Wszystkie</SelectItem>
                  {groups?.data.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Od</Label><DatePicker value={from} onChange={setFrom} /></div>
              <div className="space-y-1.5"><Label>Do</Label><DatePicker value={to} onChange={setTo} /></div>
            </div>
            <Button type="submit" className="w-full" disabled={!!loading}>{loading ? 'Przygotowuję…' : 'Pobierz plik Excel'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
