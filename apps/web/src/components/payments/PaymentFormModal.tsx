import { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Role } from "@academy/shared";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreatePayment, useCreateBulkPayments } from "@/hooks/usePayments";
import { PersonPicker, type Person } from "@/components/users/PersonPicker";
import { useGroups } from "@/hooks/useGroups";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Chosen up front when the payment is added from the student's profile. */
  student?: Person;
}

type Mode = "student" | "group";

interface FormValues {
  mode: Mode;
  groupId: string;
  amount: string;
  description: string;
  dueDate: string;
  periodStart: string;
  periodEnd: string;
}

export function PaymentFormModal({ open, onClose, student }: Props) {
  const createPayment = useCreatePayment();
  const createBulk = useCreateBulkPayments();
  const [person, setPerson] = useState<Person | null>(student ?? null);
  const [error, setError] = useState<string | null>(null);
  const { data: groupsData } = useGroups({ limit: 100 });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    reset,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      mode: "student",
      groupId: "",
      amount: "",
      description: "",
      dueDate: "",
      periodStart: "",
      periodEnd: "",
    },
  });

  const mode = watch("mode");
  const groupId = watch("groupId");

  useEffect(() => {
    if (open) return;
    reset();
    setPerson(student ?? null);
    setError(null);
  }, [open, reset, student]);

  const onSubmit = async (values: FormValues) => {
    if (values.mode === "student" ? !person : !values.groupId)
      return setError(values.mode === "student" ? "Wybierz ucznia z listy." : "Wybierz grupę.");
    setError(null);
    const payload = {
      amount: values.amount,
      description: values.description,
      dueDate: values.dueDate,
      ...(values.periodStart && { periodStart: values.periodStart }),
      ...(values.periodEnd && { periodEnd: values.periodEnd }),
    };

    try {
      if (values.mode === "student" && person)
        await createPayment.mutateAsync({ ...payload, studentId: person.id });
      else await createBulk.mutateAsync({ ...payload, groupId: values.groupId });
      onClose();
    } catch {
      setError("Nie udało się utworzyć płatności. Spróbuj ponownie.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nowa płatność</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Mode toggle */}
          <div className="flex rounded-xl border border-border overflow-hidden text-sm">
            <button
              type="button"
              onClick={() => {
                setValue("mode", "student");
                setError(null);
              }}
              className={`flex-1 py-2 transition-colors ${mode === "student" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"}`}
            >
              Dla ucznia
            </button>
            <button
              type="button"
              onClick={() => {
                setValue("mode", "group");
                setError(null);
              }}
              className={`flex-1 py-2 transition-colors ${mode === "group" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"}`}
            >
              Dla całej grupy
            </button>
          </div>

          {/* Target selector */}
          {mode === "student" ? (
            <div className="space-y-1">
              <Label>Uczeń</Label>
              <PersonPicker role={Role.STUDENT} value={person} onChange={setPerson} />
            </div>
          ) : (
            <div className="space-y-1">
              <Label>Grupa</Label>
              <Select
                value={groupId}
                onValueChange={(v: string | null) =>
                  v && setValue("groupId", v)
                }
              >
                <SelectTrigger>
                  <SelectValue>
                    {(v: string) =>
                      groupsData?.data.find((g) => g.id === v)?.name ??
                      "Wybierz grupę"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {groupsData?.data.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="amount">Kwota (PLN)</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="200.00"
                {...register("amount", { required: true, min: 0.01 })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dueDate">Termin płatności</Label>
              <Controller
                control={control}
                name="dueDate"
                rules={{ required: true }}
                render={({ field }) => (
                  <DatePicker
                    id="dueDate"
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Wybierz termin"
                  />
                )}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="description">Opis</Label>
            <Input
              id="description"
              placeholder="Lekcje — czerwiec 2026"
              {...register("description", { required: true })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="periodStart">Okres od (opcjonalnie)</Label>
              <Controller
                control={control}
                name="periodStart"
                render={({ field }) => (
                  <DatePicker
                    id="periodStart"
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="periodEnd">Okres do (opcjonalnie)</Label>
              <Controller
                control={control}
                name="periodEnd"
                render={({ field }) => (
                  <DatePicker
                    id="periodEnd"
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              className="flex-1"
            >
              Anuluj
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {isSubmitting
                ? "Tworzenie..."
                : mode === "group"
                  ? "Utwórz dla grupy"
                  : "Utwórz płatność"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
