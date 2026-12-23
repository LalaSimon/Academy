import { ClassPanel } from "@/components/classes/ClassPanel";
import { useClass } from "@/hooks/useClasses";
import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Mail,
  Phone,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronDown,
  CreditCard,
  AlertCircle,
  BadgeCheck,
  UserPlus,
  Unlink,
  UserX,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  useUser,
  useUsers,
  useLinkParentStudent,
  useUnlinkParentStudent,
} from "@/hooks/useUsers";
import { useStudentStats } from "@/hooks/useAttendance";
import {
  usePayments,
  usePaymentStats,
  useUpdatePaymentStatus,
  type Payment,
} from "@/hooks/usePayments";
import { DatePicker } from "@/components/ui/date-picker";

function StatCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: number | string;
  sub?: string;
  color: string;
}) {
  return (
    <div className={`rounded-2xl px-5 py-4 ${color}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm font-medium mt-0.5 opacity-80">{label}</p>
      {sub && <p className="text-xs opacity-60 mt-0.5">{sub}</p>}
    </div>
  );
}

function RateBar({ rate }: { rate: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${rate >= 80 ? "bg-success" : rate >= 60 ? "bg-warning" : "bg-destructive"}`}
          style={{ width: `${rate}%` }}
        />
      </div>
      <span
        className={`text-sm font-semibold w-10 text-right ${rate >= 80 ? "text-success" : rate >= 60 ? "text-warning" : "text-destructive"}`}
      >
        {rate}%
      </span>
    </div>
  );
}

type Preset = "30d" | "90d" | "6m" | "school-year" | "custom";

const PRESETS: { id: Preset; label: string }[] = [
  { id: "30d", label: "Ostatnie 30 dni" },
  { id: "90d", label: "Ostatnie 90 dni" },
  { id: "6m", label: "Ostatnie 6 mies." },
  { id: "school-year", label: "Rok szkolny" },
  { id: "custom", label: "Własny zakres" },
];

function presetToRange(preset: Preset, customFrom: string, customTo: string) {
  const now = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  if (preset === "30d")
    return { from: fmt(new Date(Date.now() - 30 * 86400000)), to: fmt(now) };
  if (preset === "90d")
    return { from: fmt(new Date(Date.now() - 90 * 86400000)), to: fmt(now) };
  if (preset === "6m")
    return { from: fmt(new Date(Date.now() - 180 * 86400000)), to: fmt(now) };
  if (preset === "school-year") {
    const sep = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
    return { from: `${sep}-09-01`, to: fmt(now) };
  }
  return { from: customFrom || undefined, to: customTo || undefined };
}

const STATUS_LABEL: Record<Payment["status"], string> = {
  PENDING: "Oczekuje",
  PAID: "Opłacona",
  OVERDUE: "Zaległa",
  REFUNDED: "Zwrócona",
  CANCELLED: "Anulowana",
};

const STATUS_STYLE: Record<Payment["status"], string> = {
  PENDING: "bg-warning-subtle text-warning",
  PAID: "bg-success-subtle text-success",
  OVERDUE: "bg-destructive-subtle text-destructive",
  REFUNDED: "bg-primary/10 text-primary",
  CANCELLED: "bg-muted text-muted-foreground",
};

const NEXT_STATUS: Partial<Record<Payment["status"], Payment["status"]>> = {
  PENDING: "PAID",
  OVERDUE: "PAID",
};

function ParentSection({
  studentId,
  isMinor,
  linkedParent,
}: {
  studentId: string;
  isMinor: boolean;
  linkedParent?: { id: string; firstName: string; lastName: string };
}) {
  const [selectedParentId, setSelectedParentId] = useState("");
  const { data: parents } = useUsers({ role: "PARENT", limit: 100 });
  const link = useLinkParentStudent();
  const unlink = useUnlinkParentStudent();

  const handleLink = () => {
    if (!selectedParentId) return;
    link.mutate(
      { parentId: selectedParentId, studentId },
      { onSuccess: () => setSelectedParentId("") },
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 }}
    >
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
        <Users className="w-3.5 h-3.5" /> Rodzic / Opiekun
      </h2>
      <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
        {linkedParent ? (
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-success-subtle flex items-center justify-center shrink-0">
              <span className="text-sm font-bold text-success">
                {`${linkedParent.firstName?.[0] ?? ""}${linkedParent.lastName?.[0] ?? ""}`.toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground">
                {linkedParent.firstName} {linkedParent.lastName}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Przypisany opiekun</p>
            </div>
            <button
              onClick={() =>
                unlink.mutate({ parentId: linkedParent.id, studentId })
              }
              disabled={unlink.isPending}
              className="flex items-center gap-1.5 text-xs font-medium text-destructive hover:text-destructive px-3 py-2 rounded-xl hover:bg-destructive-subtle transition-colors disabled:opacity-50"
            >
              <Unlink className="w-3.5 h-3.5" />
              Odłącz
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {isMinor && (
              <div className="flex items-center gap-2 text-sm text-warning bg-warning-subtle rounded-xl px-3 py-2">
                <UserX className="w-4 h-4 shrink-0" />
                Uczeń niepełnoletni bez przypisanego rodzica.
              </div>
            )}
            <div className="flex items-center gap-2">
              <select
                value={selectedParentId}
                onChange={(e) => setSelectedParentId(e.target.value)}
                className="flex-1 border border-border rounded-xl px-3 py-2 text-sm text-foreground bg-card focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Wybierz rodzica…</option>
                {parents?.data.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName} ({p.email})
                  </option>
                ))}
              </select>
              <button
                onClick={handleLink}
                disabled={!selectedParentId || link.isPending}
                className="flex items-center gap-1.5 text-sm font-medium text-primary-foreground bg-primary hover:bg-primary/90 px-4 py-2 rounded-xl transition-colors disabled:opacity-50"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Przypisz
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function StudentProfilePage() {
  const { studentId } = useParams<{ studentId: string }>();
  const [selectedClassId, setSelectedClassId] = useState("");
  const { data: selectedClass } = useClass(selectedClassId);
  const [preset, setPreset] = useState<Preset>("school-year");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [showPresets, setShowPresets] = useState(false);

  const range = presetToRange(preset, customFrom, customTo);
  const { data: student, isLoading: loadingStudent } = useUser(studentId!);
  const { data: stats, isLoading: loadingStats } = useStudentStats(
    studentId!,
    range,
  );
  const { data: paymentsData } = usePayments({ studentId, limit: 50 });
  const { data: paymentStats } = usePaymentStats({ studentId });
  const updateStatus = useUpdatePaymentStatus();

  if (loadingStudent || loadingStats) {
    return <p className="text-center py-16 text-muted-foreground">Ładowanie...</p>;
  }

  if (!student) {
    return (
      <p className="text-center py-16 text-muted-foreground">Nie znaleziono ucznia.</p>
    );
  }

  const initials =
    `${student.firstName?.[0] ?? ""}${student.lastName?.[0] ?? ""}`.toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          to="/admin/students"
          className="p-2 rounded-xl hover:bg-muted transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-muted-foreground" />
        </Link>
        <h1 className="text-xl font-semibold text-foreground">Profil ucznia</h1>
      </div>

      {/* Period filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <button
            onClick={() => setShowPresets((p) => !p)}
            className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-xl text-sm font-medium text-foreground hover:bg-muted shadow-sm"
          >
            {PRESETS.find((p) => p.id === preset)?.label}
            <ChevronDown
              size={14}
              className={`transition-transform ${showPresets ? "rotate-180" : ""}`}
            />
          </button>
          {showPresets && (
            <div className="absolute top-full mt-1 left-0 z-20 bg-card border border-border rounded-xl shadow-lg py-1 min-w-44">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setPreset(p.id);
                    setShowPresets(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-sm hover:bg-muted ${preset === p.id ? "text-primary font-medium" : "text-foreground"}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {preset === "custom" && (
          <>
            <DatePicker
              value={customFrom}
              onChange={setCustomFrom}
              className="w-40 rounded-xl"
            />
            <span className="text-muted-foreground text-sm">–</span>
            <DatePicker
              value={customTo}
              onChange={setCustomTo}
              className="w-40 rounded-xl"
            />
          </>
        )}

        {preset !== "custom" && range.from && (
          <span className="text-xs text-muted-foreground">
            {new Date(range.from).toLocaleDateString("pl-PL", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
            {" – "}
            {new Date(range.to!).toLocaleDateString("pl-PL", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        )}
      </div>

      {/* Student card */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-2xl border border-border shadow-sm p-6 flex items-center gap-5"
      >
        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
          <span className="text-xl font-bold text-primary">{initials}</span>
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-semibold text-foreground">
            {student.firstName} {student.lastName}
          </h2>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
            {student.email && (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="w-3.5 h-3.5" />
                {student.email}
              </span>
            )}
            {student.phone && (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Phone className="w-3.5 h-3.5" />
                {student.phone}
              </span>
            )}
          </div>
        </div>
        <div
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${student.isActive ? "bg-success-subtle text-success" : "bg-muted text-muted-foreground"}`}
        >
          {student.isActive ? "Aktywny" : "Nieaktywny"}
        </div>
      </motion.div>

      {/* Rodzic / Opiekun */}
      <ParentSection
        studentId={studentId!}
        isMinor={student.isMinor}
        linkedParent={student.asStudent?.[0]?.parent}
      />

      {stats && (
        <>
          {/* Overall stats */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Frekwencja ogółem
            </h2>
            {stats.overall.total === 0 ? (
              <div className="bg-card rounded-2xl border border-border shadow-sm py-10 text-center text-muted-foreground text-sm">
                Brak danych o frekwencji.
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-3">
                <StatCard
                  label="Łącznie zajęć"
                  value={stats.overall.total}
                  color="bg-muted text-foreground"
                />
                <StatCard
                  label="Obecny"
                  value={stats.overall.present}
                  color="bg-success-subtle text-success"
                />
                <StatCard
                  label="Nieobecny"
                  value={stats.overall.absent}
                  color="bg-destructive-subtle text-destructive"
                />
                <StatCard
                  label="Frekwencja"
                  value={`${stats.overall.attendanceRate}%`}
                  color={
                    stats.overall.attendanceRate >= 80
                      ? "bg-success-subtle text-success"
                      : stats.overall.attendanceRate >= 60
                        ? "bg-warning-subtle text-warning"
                        : "bg-destructive-subtle text-destructive"
                  }
                />
              </div>
            )}
          </motion.div>

          {/* Per-group breakdown */}
          {stats.byGroup.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                <Users className="w-3.5 h-3.5" /> Grupy
              </h2>
              <div className="space-y-3">
                {stats.byGroup.map((bg, i) => (
                  <motion.div
                    key={bg.group.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.05 }}
                    className="relative transition-colors hover:border-primary/50 bg-card rounded-2xl border border-border shadow-sm px-5 py-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-foreground">
                          <Link to={`/admin/groups/${bg.group.id}`} className="outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring">
                            {bg.group.name}
                          </Link>
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {[bg.group.language, bg.group.level]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {bg.total} zajęć
                      </span>
                    </div>

                    <RateBar rate={bg.attendanceRate} />

                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center gap-2 bg-success-subtle rounded-xl px-3 py-2">
                        <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-success">
                            {bg.present}
                          </p>
                          <p className="text-xs text-success opacity-70">
                            Obecny
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 bg-destructive-subtle rounded-xl px-3 py-2">
                        <XCircle className="w-4 h-4 text-destructive shrink-0" />
                        <div>
                          <p className="text-sm font-semibold text-destructive">
                            {bg.absent}
                          </p>
                          <p className="text-xs text-destructive opacity-70">
                            Nieobecny
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Payments summary */}
          {paymentStats && paymentStats.total > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                <CreditCard className="w-3.5 h-3.5" /> Płatności — podsumowanie
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <StatCard
                  label="Łącznie"
                  value={`${paymentStats.totalAmount.toFixed(0)} PLN`}
                  sub={`${paymentStats.total} faktur`}
                  color="bg-muted text-foreground"
                />
                <StatCard
                  label="Opłacone"
                  value={`${paymentStats.paidAmount.toFixed(0)} PLN`}
                  sub={`${paymentStats.paid} faktur`}
                  color="bg-success-subtle text-success"
                />
                <StatCard
                  label="Zaległe"
                  value={`${paymentStats.overdueAmount.toFixed(0)} PLN`}
                  sub={`${paymentStats.overdue + paymentStats.pending} do zapłaty`}
                  color={
                    paymentStats.overdueAmount > 0
                      ? "bg-destructive-subtle text-destructive"
                      : "bg-muted text-muted-foreground"
                  }
                />
              </div>
            </motion.div>
          )}

          {/* Recent history */}
          {stats.history.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" /> Ostatnie zajęcia
              </h2>
              <div className="bg-card rounded-2xl border border-border shadow-sm divide-y divide-border">
                {stats.history.slice(0, 10).map((h, i) => (
                  <div key={i} className="relative flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/50">
                    <div
                      className={`w-2 h-2 rounded-full shrink-0 ${h.status === "PRESENT" ? "bg-success" : "bg-destructive"}`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        <button
                          type="button"
                          onClick={() => setSelectedClassId(h.class.id)}
                          className="outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                        >
                          {h.class.title}
                        </button>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {h.class.group?.name ?? "Zajęcia indywidualne"}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-muted-foreground">
                        {new Date(h.class.scheduledAt).toLocaleDateString(
                          "pl-PL",
                          { day: "numeric", month: "short", year: "numeric" },
                        )}
                      </p>
                      <p
                        className={`text-xs font-medium mt-0.5 ${h.status === "PRESENT" ? "text-success" : "text-destructive"}`}
                      >
                        {h.status === "PRESENT" ? "Obecny" : "Nieobecny"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
          {/* Payments list */}
          {paymentsData && paymentsData.data.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                <CreditCard className="w-3.5 h-3.5" /> Lista płatności
              </h2>
              <div className="bg-card rounded-2xl border border-border shadow-sm divide-y divide-border">
                {paymentsData.data.map((p) => {
                  const isOverdue =
                    p.status === "OVERDUE" ||
                    (p.status === "PENDING" &&
                      new Date(p.dueDate) < new Date());
                  const next = NEXT_STATUS[p.status];
                  return (
                    <div
                      key={p.id}
                      className="flex items-center gap-3 px-5 py-3.5"
                    >
                      <div className="shrink-0">
                        {p.status === "PAID" ? (
                          <BadgeCheck className="w-5 h-5 text-success" />
                        ) : isOverdue ? (
                          <AlertCircle className="w-5 h-5 text-destructive" />
                        ) : (
                          <CreditCard className="w-5 h-5 text-warning" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {p.description}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Termin:{" "}
                          {new Date(p.dueDate).toLocaleDateString("pl-PL", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                          {p.paidAt &&
                            ` · opłacono ${new Date(p.paidAt).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-semibold text-foreground">
                          {Number(p.amount).toFixed(0)} {p.currency}
                        </span>
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-lg ${STATUS_STYLE[p.status]}`}
                        >
                          {STATUS_LABEL[p.status]}
                        </span>
                        {next && (
                          <button
                            onClick={() =>
                              updateStatus.mutate({ id: p.id, status: next })
                            }
                            className="text-xs text-primary hover:text-primary/80 font-medium px-2 py-0.5 rounded-lg hover:bg-primary/10 transition-colors"
                          >
                            Oznacz jako opłaconą
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {paymentsData && paymentsData.data.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                <CreditCard className="w-3.5 h-3.5" /> Płatności
              </h2>
              <div className="bg-card rounded-2xl border border-border shadow-sm py-10 text-center text-muted-foreground text-sm">
                Brak płatności dla tego ucznia.
              </div>
            </motion.div>
          )}
        </>
      )}
      {selectedClass && (
        <ClassPanel key={selectedClass.id} cls={selectedClass} onClose={() => setSelectedClassId("")} />
      )}
    </div>
  );
}
