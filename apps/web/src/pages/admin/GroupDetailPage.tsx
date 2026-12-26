import { Role } from "@academy/shared";
import { ClassPanel } from "@/components/classes/ClassPanel";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useRowLink } from "@/hooks/useRowLink";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Pencil, Plus, Trash2, UserPlus, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageTabs, usePageTab, type PageTab } from "@/components/ui/page-tabs";
import { EmptyState, RowList, Section } from "@/components/ui/section";
import { ClassList } from "@/components/classes/ClassList";
import { useNow } from "@/hooks/useNow";
import { DAY_LABELS, scheduleLabel } from "@/lib/groups";
import { formatMoney } from "@/lib/payments";
import { startOfDay, subDays } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useGroup,
  useAddStudentToGroup,
  useRemoveStudentFromGroup,
  useAddGroupSchedule,
  useRemoveGroupSchedule,
  useGenerateClasses,
  type GroupSchedulePayload,
  type Group,
} from "@/hooks/useGroups";
import { useUsers } from "@/hooks/useUsers";
import { useClasses } from "@/hooks/useClasses";
import { GroupFormModal } from "@/components/groups/GroupFormModal";
import { MaterialsPanel } from "@/components/materials/MaterialsPanel";
import {
  useGroupMaterials,
  useAssignMaterialToGroup,
  useUnassignMaterialFromGroup,
} from "@/hooks/useMaterials";

const DEFAULT_SLOT: GroupSchedulePayload = {
  dayOfWeek: 0,
  startTime: "18:00",
  durationMin: 60,
  pricePerClass: "",
};

const TAB_IDS: PageTab[] = [
  { id: "zajecia", label: "" },
  { id: "uczniowie", label: "" },
  { id: "materialy", label: "" },
];

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const now = useNow();
  const tab = usePageTab(TAB_IDS);
  const [showPast, setShowPast] = useState(false);
  const { data: group, isLoading } = useGroup(id!);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [billFrom, setBillFrom] = useState("");
  const debouncedStudentSearch = useDebouncedValue(studentSearch.trim());
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const rowLink = useRowLink();
  const [newSlot, setNewSlot] = useState<GroupSchedulePayload>({
    ...DEFAULT_SLOT,
  });
  const [genYear, setGenYear] = useState(() => new Date().getFullYear());
  const [genMonth, setGenMonth] = useState(() => new Date().getMonth() + 1);
  const [generateResult, setGenerateResult] = useState<{
    created: number;
  } | null>(null);

  const addStudent = useAddStudentToGroup();
  const removeStudent = useRemoveStudentFromGroup();
  const addSchedule = useAddGroupSchedule();
  const removeSchedule = useRemoveGroupSchedule();
  const generateClasses = useGenerateClasses();
  const { data: groupMaterials = [] } = useGroupMaterials(id!);
  const { data: classes } = useClasses({ groupId: id!, from: startOfDay(now).toISOString(), limit: 20 });
  const { data: pastClasses } = useClasses({
    groupId: id!,
    from: startOfDay(subDays(now, 90)).toISOString(),
    to: new Date(startOfDay(now).getTime() - 1).toISOString(),
    limit: 200,
  });
  const assignMaterial = useAssignMaterialToGroup();
  const unassignMaterial = useUnassignMaterialFromGroup();

  const { data: allStudents } = useUsers({
    role: Role.STUDENT,
    search: debouncedStudentSearch || undefined,
    limit: 50,
  });

  const enrolledIds = new Set(group?.students.map((s) => s.student.id) ?? []);
  const availableStudents =
    allStudents?.data.filter((s) => !enrolledIds.has(s.id)) ?? [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!group) return <PageHeader title="Nie znaleziono grupy" back={{ to: "/admin/groups", label: "Grupy" }} />;

  const selectedClass = [...(classes?.data ?? []), ...(pastClasses?.data ?? [])].find((c) => c.id === selectedClassId);

  const start = startOfDay(now);
  const upcoming = (classes?.data ?? []).filter((c) => new Date(c.scheduledAt) >= start);
  const past = (pastClasses?.data ?? []).slice().reverse();
  const seats = `${group._count.students} z ${group.maxStudents}`;
  const full = group._count.students >= group.maxStudents;
  const tabs: PageTab[] = [
    { id: "zajecia", label: "Zajęcia" },
    { id: "uczniowie", label: "Uczniowie", hint: seats },
    { id: "materialy", label: "Materiały", hint: groupMaterials.length || undefined },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ to: "/admin/groups", label: "Grupy" }}
        title={group.name}
        meta={
          <>
            {(group.language || group.level) && (
              <span>{[group.language, group.level].filter(Boolean).join(", ")}</span>
            )}
            <span>
              prowadzi{" "}
              <Link to={`/admin/teachers/${group.teacher.id}`} className="text-foreground underline-offset-4 hover:underline">
                {group.teacher.firstName} {group.teacher.lastName}
              </Link>
            </span>
            <span>{scheduleLabel(group.schedules) || "brak stałych terminów"}</span>
            {!group.isActive && <span className="font-medium text-warning">nieaktywna</span>}
          </>
        }
      >
        <Button variant="outline" onClick={() => setEditModalOpen(true)}><Pencil /> Edytuj</Button>
        <Button onClick={() => setAddModalOpen(true)}><UserPlus /> Dodaj ucznia</Button>
      </PageHeader>
      <PageTabs tabs={tabs} active={tab} label="Grupa" />

      {tab === "zajecia" && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Section
            title={showPast ? "Minione zajęcia" : "Nadchodzące zajęcia"}
            action={
              <Button variant="ghost" size="sm" onClick={() => setShowPast((v) => !v)}>
                {showPast ? "Pokaż nadchodzące" : "Pokaż minione"}
              </Button>
            }
          >
            <ClassList flat
              classes={showPast ? past : upcoming}
              onOpen={setSelectedClassId}
              empty={showPast ? "Brak zajęć z ostatnich 90 dni." : "Brak zaplanowanych zajęć. Utwórz je ze stałych terminów obok."}
            />
          </Section>
          <Section
            title="Stałe terminy"
            action={
              <Button variant="ghost" size="sm" onClick={() => { setNewSlot({ ...DEFAULT_SLOT }); setScheduleModalOpen(true); }}>
                <Plus /> Dodaj
              </Button>
            }
          >
            {group.schedules.length === 0 ? (
              <EmptyState>Dodaj dzień i godzinę, a potem utworzysz z nich zajęcia na cały miesiąc.</EmptyState>
            ) : (
              <>
                <RowList>
                  {group.schedules.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div>
                        <p className="font-medium">{DAY_LABELS[s.dayOfWeek]}, {s.startTime}</p>
                        <p className="text-muted-foreground">{s.durationMin} min, {formatMoney(s.pricePerClass)} za zajęcia</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Usuń termin: ${DAY_LABELS[s.dayOfWeek]}, ${s.startTime}`}
                        onClick={() => confirm("Usunąć ten termin? Utworzone już zajęcia zostaną.") && removeSchedule.mutate({ groupId: id!, scheduleId: s.id })}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  ))}
                </RowList>
                <Button variant="outline" className="mt-3 w-full" onClick={() => { setGenerateResult(null); setGenerateModalOpen(true); }}>
                  Utwórz zajęcia na miesiąc
                </Button>
              </>
            )}
          </Section>
        </div>
      )}

      {tab === "uczniowie" && (
        group.students.length === 0 ? <EmptyState>W tej grupie nie ma jeszcze uczniów.</EmptyState> : (
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <Table className="table-fixed sm:min-w-[560px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-4 sm:w-[36%] text-muted-foreground">Imię i nazwisko</TableHead>
                  <TableHead className="hidden px-4 text-muted-foreground sm:table-cell">E-mail</TableHead>
                  <TableHead className="hidden w-32 px-4 text-muted-foreground sm:table-cell">W grupie od</TableHead>
                  <TableHead className="w-28"><span className="sr-only">Akcje</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.students.map(({ student, joinedAt }) => (
                  <TableRow key={student.id} onClick={rowLink(`/admin/students/${student.id}`)} className="cursor-pointer">
                    <TableCell className="truncate px-4 py-3 font-medium">
                      <Link to={`/admin/students/${student.id}`} className="underline-offset-4 hover:underline">{student.firstName} {student.lastName}</Link>
                    </TableCell>
                    <TableCell className="hidden truncate px-4 py-3 text-muted-foreground sm:table-cell">{student.email}</TableCell>
                    <TableCell className="hidden px-4 py-3 text-muted-foreground sm:table-cell">{new Date(joinedAt).toLocaleDateString("pl-PL")}</TableCell>
                    <TableCell className="px-2 py-2 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Wypisz: ${student.firstName} ${student.lastName}`}
                        onClick={() => confirm(`Wypisać z grupy: ${student.firstName} ${student.lastName}?`) && removeStudent.mutate({ groupId: id!, studentId: student.id })}
                      >
                        Wypisz
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )
      )}

      {tab === "materialy" && (
        <MaterialsPanel
          assigned={groupMaterials}
          onAssign={(materialId) => assignMaterial.mutate({ materialId, groupId: id! })}
          onRemove={(materialId) => unassignMaterial.mutate({ materialId, groupId: id! })}
          isRemoving={unassignMaterial.isPending}
        />
      )}

      {/* Add student modal */}
      <Dialog
        open={addModalOpen}
        onOpenChange={(v) => !v && setAddModalOpen(false)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Dodaj ucznia do grupy</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <Input
              placeholder="Szukaj ucznia..."
              value={studentSearch}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setStudentSearch(e.target.value)
              }
              className="rounded-xl"
            />
            <div className="space-y-1">
              <Label htmlFor="bill-from">Naliczaj płatności od</Label>
              <DatePicker id="bill-from" value={billFrom} onChange={setBillFrom} placeholder="Od dziś" />
            </div>
            <div className="max-h-72 overflow-y-auto space-y-1">
              {availableStudents.length === 0 && (
                <p className="text-center text-sm text-muted-foreground py-6">
                  {studentSearch
                    ? "Brak wyników"
                    : "Wszyscy uczniowie są już w grupie"}
                </p>
              )}
              {availableStudents.map((s) => (
                <button
                  key={s.id}
                  disabled={addStudent.isPending}
                  onClick={() => {
                    if (full && !confirm(`Grupa jest pełna (${seats}). Zapisać mimo to?`)) return;
                    addStudent.mutate({ groupId: id!, studentId: s.id, billFrom: billFrom || undefined }, {
                      onError: () => toast.error("Nie udało się zapisać ucznia"),
                      onSuccess: () => {
                        toast.success(`Zapisano: ${s.firstName} ${s.lastName}`);
                        setAddModalOpen(false);
                        setStudentSearch("");
                        setBillFrom("");
                      },
                    });
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-primary/10 transition-colors text-left group"
                >
                  <div>
                    <p className="font-medium text-foreground text-sm">
                      {s.firstName} {s.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">{s.email}</p>
                  </div>
                  <UserPlus className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </button>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit group modal */}
      <GroupFormModal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        editGroup={group as unknown as Group}
      />

      {/* Add schedule slot modal */}
      <Dialog
        open={scheduleModalOpen}
        onOpenChange={(v) => !v && setScheduleModalOpen(false)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Dodaj termin zajęć</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div className="space-y-1">
              <Label className="text-xs">Dzień tygodnia</Label>
              <Select
                value={String(newSlot.dayOfWeek)}
                onValueChange={(v: string | null) =>
                  v && setNewSlot((s) => ({ ...s, dayOfWeek: Number(v) }))
                }
              >
                <SelectTrigger>
                  <SelectValue>{DAY_LABELS[newSlot.dayOfWeek]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {DAY_LABELS.map((label, idx) => (
                    <SelectItem key={idx} value={String(idx)}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Godzina</Label>
                <Input
                  type="time"
                  value={newSlot.startTime}
                  onChange={(e) =>
                    setNewSlot((s) => ({ ...s, startTime: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Czas trwania (min)</Label>
                <Input
                  type="number"
                  min={15}
                  max={480}
                  value={newSlot.durationMin}
                  onChange={(e) =>
                    setNewSlot((s) => ({
                      ...s,
                      durationMin: Number(e.target.value),
                    }))
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Cena za lekcję (PLN)</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="120.00"
                value={newSlot.pricePerClass}
                onChange={(e) =>
                  setNewSlot((s) => ({ ...s, pricePerClass: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Obowiązuje od</Label>
              <DatePicker
                value={newSlot.effectiveFrom ?? ""}
                onChange={(v) =>
                  setNewSlot((s) => ({ ...s, effectiveFrom: v || undefined }))
                }
              />
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                variant="ghost"
                className="flex-1"
                onClick={() => setScheduleModalOpen(false)}
              >
                Anuluj
              </Button>
              <Button
                className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground"
                disabled={!newSlot.pricePerClass || addSchedule.isPending}
                onClick={() => {
                  addSchedule.mutate(
                    { groupId: id!, ...newSlot },
                    { onSuccess: () => setScheduleModalOpen(false) },
                  );
                }}
              >
                {addSchedule.isPending ? "Zapisywanie..." : "Dodaj termin"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Generate classes modal */}
      <Dialog
        open={generateModalOpen}
        onOpenChange={(v) => !v && setGenerateModalOpen(false)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Utwórz zajęcia na miesiąc</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            {generateResult ? (
              <div className="text-center py-4 space-y-2">
                <div className="w-12 h-12 rounded-full bg-success-subtle text-success flex items-center justify-center mx-auto">
                  <Zap className="w-6 h-6" />
                </div>
                <p className="font-medium text-foreground">
                  Utworzono zajęcia: {generateResult.created}
                </p>
                <p className="text-sm text-muted-foreground">
                  Istniejące zajęcia zostały pominięte
                </p>
                <Button
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                  onClick={() => setGenerateModalOpen(false)}
                >
                  Zamknij
                </Button>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Zajęcia grupy <strong>{group.name}</strong> powstaną według stałych terminów. Te, które już są w kalendarzu, zostaną pominięte.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Rok</Label>
                    <Input
                      type="number"
                      min={2024}
                      max={2030}
                      value={genYear}
                      onChange={(e) => setGenYear(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Miesiąc</Label>
                    <Select
                      value={String(genMonth)}
                      onValueChange={(v: string | null) =>
                        v && setGenMonth(Number(v))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue>
                          {new Date(genYear, genMonth - 1, 1).toLocaleString(
                            "pl",
                            { month: "long" },
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => (
                          <SelectItem key={i + 1} value={String(i + 1)}>
                            {new Date(2026, i, 1).toLocaleString("pl", {
                              month: "long",
                            })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    className="flex-1"
                    onClick={() => setGenerateModalOpen(false)}
                  >
                    Anuluj
                  </Button>
                  <Button
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground"
                    disabled={
                      generateClasses.isPending || !group.schedules.length
                    }
                    onClick={() => {
                      generateClasses.mutate(
                        { groupId: id!, year: genYear, month: genMonth },
                        {
                          onSuccess: (data) =>
                            setGenerateResult({ created: data.created }),
                        },
                      );
                    }}
                  >
                    {generateClasses.isPending ? "Tworzę…" : "Utwórz zajęcia"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {selectedClass && (
        <ClassPanel key={selectedClass.id} cls={selectedClass} onClose={() => setSelectedClassId(null)} />
      )}
    </div>
  );
}
