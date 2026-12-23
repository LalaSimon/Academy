import { DatePicker } from '@/components/ui/date-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PERIOD_LABELS, type Period, type PeriodPreset } from '@/lib/period';

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={value.preset} onValueChange={(v: string | null) => v && onChange({ ...value, preset: v as PeriodPreset })}>
        <SelectTrigger className="w-44" aria-label="Okres">
          <SelectValue>{(v: PeriodPreset) => PERIOD_LABELS[v]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {Object.entries(PERIOD_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
        </SelectContent>
      </Select>
      {value.preset === 'custom' && (
        <>
          <DatePicker value={value.from} onChange={(from) => onChange({ ...value, from })} className="w-40" />
          <span className="text-muted-foreground">–</span>
          <DatePicker value={value.to} onChange={(to) => onChange({ ...value, to })} className="w-40" />
        </>
      )}
    </div>
  );
}
