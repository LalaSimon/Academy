import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { LANGUAGE_LABEL, Language, Level, Role } from '@academy/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCreateGroup, useUpdateGroup, type Group, type GroupSchedulePayload } from '@/hooks/useGroups';
import { useUsers } from '@/hooks/useUsers';

const DAY_LABELS = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

interface SlotState {
  dayOfWeek: number;
  startTime: string;
  durationMin: number;
  pricePerClass: string;
}

interface FormValues {
  name: string;
  description: string;
  language: Language | '';
  level: Level | '';
  maxStudents: number;
  teacherId: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  editGroup?: Group | null;
}

const DEFAULT_SLOT: SlotState = { dayOfWeek: 0, startTime: '18:00', durationMin: 60, pricePerClass: '' };

export function GroupFormModal({ open, onClose, editGroup }: Props) {
  const isEdit = !!editGroup;
  const createGroup = useCreateGroup();
  const updateGroup = useUpdateGroup();
  const [apiError, setApiError] = useState<string | null>(null);
  const [slots, setSlots] = useState<SlotState[]>([]);
  const { data: teachersData } = useUsers({ role: Role.TEACHER, limit: 100 });

  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } = useForm<FormValues>({
    defaultValues: { language: '', level: '', maxStudents: 10 },
  });

  useEffect(() => {
    setApiError(null);
    if (editGroup) {
      reset({
        name: editGroup.name,
        description: editGroup.description ?? '',
        language: editGroup.language ?? '',
        level: editGroup.level ?? '',
        maxStudents: editGroup.maxStudents,
        teacherId: editGroup.teacher.id,
      });
      setSlots([]); // edycja harmonogramu odbywa się w GroupDetailPage
    } else {
      reset({ name: '', description: '', language: Language.ENGLISH, level: '', maxStudents: 10, teacherId: '' });
      setSlots([]);
    }
  }, [editGroup, open, reset]);

  const teacherId = watch('teacherId');
  const language = watch('language');
  const level = watch('level');

  const addSlot = () => setSlots((prev) => [...prev, { ...DEFAULT_SLOT }]);

  const removeSlot = (i: number) => setSlots((prev) => prev.filter((_, idx) => idx !== i));

  const updateSlot = (i: number, field: keyof SlotState, value: string | number) =>
    setSlots((prev) => prev.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)));

  const onSubmit = async (data: FormValues) => {
    setApiError(null);
    try {
      const payload = {
        ...data,
        description: data.description || undefined,
        language: data.language || undefined,
        level: data.level || undefined,
      };

      if (isEdit) {
        await updateGroup.mutateAsync({ id: editGroup!.id, ...payload });
      } else {
        const schedules: GroupSchedulePayload[] = slots
          .filter((s) => s.pricePerClass && s.startTime)
          .map((s) => ({
            dayOfWeek: Number(s.dayOfWeek),
            startTime: s.startTime,
            durationMin: Number(s.durationMin),
            pricePerClass: s.pricePerClass,
          }));
        await createGroup.mutateAsync({ ...payload, schedules: schedules.length ? schedules : undefined });
      }
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
      if (Array.isArray(msg)) setApiError(msg.join(', '));
      else setApiError(msg ?? 'Wystąpił błąd. Spróbuj ponownie.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edytuj grupę' : 'Nowa grupa'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
          <div className="space-y-1">
            <Label htmlFor="name">Nazwa grupy</Label>
            <Input id="name" {...register('name', { required: true })} placeholder="np. Angielski A1 — Poniedziałki" />
            {errors.name && <p className="text-xs text-destructive">Wymagane</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Język</Label>
              <Select value={language} onValueChange={(v: Language | '' | null) => v && setValue('language', v)}>
                <SelectTrigger className="w-full" aria-label="Język">
                  <SelectValue>{(v: Language | '') => v ? LANGUAGE_LABEL[v] : <span className="text-muted-foreground">Wybierz język</span>}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.values(Language).map((v) => <SelectItem key={v} value={v}>{LANGUAGE_LABEL[v]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Poziom</Label>
              <Select value={level} onValueChange={(v: Level | '' | null) => v && setValue('level', v)}>
                <SelectTrigger className="w-full" aria-label="Poziom">
                  <SelectValue>{(v: string) => v || <span className="text-muted-foreground">Wybierz poziom</span>}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.values(Level).map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Nauczyciel</Label>
            <Select
              value={teacherId ?? ''}
              onValueChange={(v: string | null) => setValue('teacherId', v ?? '', { shouldValidate: true })}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {teacherId
                    ? (() => {
                        const t = teachersData?.data.find((t) => t.id === teacherId);
                        return t ? `${t.firstName ?? ''} ${t.lastName ?? ''}`.trim() : teacherId;
                      })()
                    : <span className="text-muted-foreground">Wybierz nauczyciela</span>}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {teachersData?.data.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.firstName ?? ''} {t.lastName ?? ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.teacherId && <p className="text-xs text-destructive">Wymagane</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="maxStudents">Maks. uczniów</Label>
              <Input id="maxStudents" type="number" min={1} max={50} {...register('maxStudents', { valueAsNumber: true })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="description">Opis (opcjonalnie)</Label>
              <Input id="description" {...register('description')} placeholder="Krótki opis" />
            </div>
          </div>

          {/* Harmonogram — tylko przy tworzeniu */}
          {!isEdit && (
            <div className="space-y-3 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">Harmonogram zajęć cyklicznych</p>
                  <p className="text-xs text-muted-foreground">Zajęcia generowane automatycznie co miesiąc</p>
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={addSlot} className="gap-1.5 text-primary hover:text-primary/80">
                  <Plus className="w-3.5 h-3.5" />
                  Dodaj slot
                </Button>
              </div>

              {slots.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-3 border border-dashed border-border rounded-xl">
                  Brak slotów — grupa bez zajęć cyklicznych
                </p>
              )}

              {slots.map((slot, i) => (
                <div key={i} className="border border-border rounded-xl p-3 space-y-2 bg-muted/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">Slot {i + 1}</span>
                    <button type="button" onClick={() => removeSlot(i)} className="text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Dzień tygodnia</Label>
                      <Select
                        value={String(slot.dayOfWeek)}
                        onValueChange={(v: string | null) => v && updateSlot(i, 'dayOfWeek', Number(v))}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue>{DAY_LABELS[slot.dayOfWeek]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {DAY_LABELS.map((label, idx) => (
                            <SelectItem key={idx} value={String(idx)}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Godzina</Label>
                      <Input
                        type="time"
                        value={slot.startTime}
                        onChange={(e) => updateSlot(i, 'startTime', e.target.value)}
                        className="h-8 text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Czas trwania (min)</Label>
                      <Input
                        type="number"
                        min={15}
                        max={480}
                        value={slot.durationMin}
                        onChange={(e) => updateSlot(i, 'durationMin', Number(e.target.value))}
                        className="h-8 text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Cena za lekcję (PLN)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="120.00"
                        value={slot.pricePerClass}
                        onChange={(e) => updateSlot(i, 'pricePerClass', e.target.value)}
                        className="h-8 text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {apiError && (
            <p className="text-sm text-destructive bg-destructive-subtle px-3 py-2 rounded-lg">{apiError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>Anuluj</Button>
            <Button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary/90 text-primary-foreground">
              {isSubmitting ? 'Zapisywanie...' : isEdit ? 'Zapisz zmiany' : 'Utwórz grupę'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
