import {
  ATTENDANCE_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  ROLE_LABEL,
} from '@academy/shared';
import { BadRequestException, Injectable } from '@nestjs/common';
import { Workbook } from 'exceljs';
import { AttendanceStatus, ClassStatus, PaymentStatus } from '@prisma/client';
import { formatPlDate, formatPlDateTime } from '../../common/utils/format-date';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportPaymentsDto } from './dto/report-payments.dto';
import { ReportAttendanceDto } from './dto/report-attendance.dto';
import { ReportStudentsDto } from './dto/report-students.dto';
import { buildReportSheet, ReportColumn, SummaryRow } from './xlsx-builder';

// Light status cell backgrounds (ARGB), matching the colours in the app
const PAYMENT_STATUS_FILL: Record<string, string> = {
  [PAYMENT_STATUS_LABEL.PAID]: 'FFD1FAE5',
  [PAYMENT_STATUS_LABEL.PENDING]: 'FFFEF3C7',
  [PAYMENT_STATUS_LABEL.OVERDUE]: 'FFFEE2E2',
  [PAYMENT_STATUS_LABEL.REFUNDED]: 'FFF3F4F6',
  [PAYMENT_STATUS_LABEL.CANCELLED]: 'FFF3F4F6',
};

/**
 * Twardy limit wierszy raportu.
 *
 * `exceljs` buduje CAŁY skoroszyt w pamięci, a zapytania nie miały ani paginacji,
 * ani wymaganego zakresu dat — `GET /reports/students` bez filtrów zaciągał
 * wszystkich użytkowników naraz. Rola ADMIN jest zaufana, ale przejęta sesja
 * albo pomyłka w skrypcie kładły proces. Lepiej zwrócić czytelny błąd
 * z podpowiedzią, niż OOM-ować API w trakcie generowania.
 */
const MAX_REPORT_ROWS = 20_000;

/**
 * Pobieramy o jeden wiersz więcej niż limit: jeśli wrócił, wynik jest za duży.
 * Sprawdzenie po `take` (a nie osobnym `count`) znaczy, że nadmiarowe dane
 * nigdy nie trafiają do pamięci.
 */
function assertWithinLimit(rows: unknown[], what: string): void {
  if (rows.length > MAX_REPORT_ROWS) {
    throw new BadRequestException(
      `Raport „${what}" przekracza ${MAX_REPORT_ROWS} wierszy — zaweź zakres dat lub filtry.`,
    );
  }
}

export interface GeneratedReport {
  workbook: Workbook;
  filename: string;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Płatności ───────────────────────────────────────────────────────
  async paymentsReport(query: ReportPaymentsDto): Promise<GeneratedReport> {
    const { studentId, groupId, status, from, to } = query;

    const where: Record<string, unknown> = {};
    if (studentId) where.studentId = studentId;
    if (status) where.status = status;
    if (from || to) {
      const dueDate: Record<string, unknown> = {};
      if (from) dueDate.gte = new Date(from);
      if (to) dueDate.lte = new Date(to);
      where.dueDate = dueDate;
    }
    if (groupId) {
      where.student = {
        studentGroups: { some: { groupId, isActive: true } },
      };
    }

    const payments = await this.prisma.payment.findMany({
      where,
      include: {
        student: {
          select: { firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { dueDate: 'desc' },
      take: MAX_REPORT_ROWS + 1,
    });
    assertWithinLimit(payments, 'Płatności');

    const columns: ReportColumn[] = [
      { header: 'Uczeń', key: 'student', type: 'text' },
      { header: 'Email', key: 'email', type: 'text' },
      { header: 'Opis', key: 'description', type: 'text' },
      { header: 'Kwota', key: 'amount', type: 'currency' },
      {
        header: 'Status',
        key: 'status',
        type: 'text',
        colorMap: PAYMENT_STATUS_FILL,
      },
      { header: 'Termin', key: 'dueDate', type: 'date' },
      { header: 'Opłacono', key: 'paidAt', type: 'date' },
    ];

    const rows = payments.map((p) => ({
      student: `${p.student.firstName} ${p.student.lastName}`,
      email: p.student.email,
      description: p.description,
      amount: Number(p.amount),
      status: PAYMENT_STATUS_LABEL[p.status],
      dueDate: p.dueDate,
      paidAt: p.paidAt ?? null,
    }));

    const acc = {
      total: 0,
      paid: 0,
      overdue: 0,
      pending: 0,
      paidCount: 0,
      overdueCount: 0,
      pendingCount: 0,
    };
    for (const p of payments) {
      const amount = Number(p.amount);
      acc.total += amount;
      if (p.status === PaymentStatus.PAID) {
        acc.paid += amount;
        acc.paidCount++;
      } else if (p.status === PaymentStatus.OVERDUE) {
        acc.overdue += amount;
        acc.overdueCount++;
      } else if (p.status === PaymentStatus.PENDING) {
        acc.pending += amount;
        acc.pendingCount++;
      }
    }

    const summaries: SummaryRow[] = [
      { label: `RAZEM (${payments.length})`, values: { amount: acc.total } },
      {
        label: `Zapłacone (${acc.paidCount})`,
        values: { amount: acc.paid },
      },
      {
        label: `Zaległe (${acc.overdueCount})`,
        values: { amount: acc.overdue },
      },
      {
        label: `Oczekujące (${acc.pendingCount})`,
        values: { amount: acc.pending },
      },
    ];

    const filters = await this.buildFilterLines({
      from,
      to,
      status: status ? PAYMENT_STATUS_LABEL[status] : undefined,
      studentId,
      groupId,
    });

    const workbook = new Workbook();
    buildReportSheet(
      workbook,
      'Płatności',
      columns,
      rows,
      { title: 'Raport płatności', filters },
      summaries,
    );

    return { workbook, filename: this.filename('platnosci') };
  }

  // ── Frekwencja ──────────────────────────────────────────────────────
  async attendanceReport(query: ReportAttendanceDto): Promise<GeneratedReport> {
    const { studentId, groupId, from, to } = query;

    const classWhere: Record<string, unknown> = {};
    if (from || to) {
      const scheduledAt: Record<string, unknown> = {};
      if (from) scheduledAt.gte = new Date(from);
      if (to) scheduledAt.lte = new Date(to);
      classWhere.scheduledAt = scheduledAt;
    }
    if (groupId) classWhere.groupId = groupId;

    const where: Record<string, unknown> = {};
    if (studentId) where.studentId = studentId;
    if (Object.keys(classWhere).length) where.class = classWhere;

    const records = await this.prisma.attendance.findMany({
      where,
      select: {
        status: true,
        student: {
          select: { id: true, firstName: true, lastName: true },
        },
        class: { select: { group: { select: { name: true } } } },
      },
      take: MAX_REPORT_ROWS + 1,
    });
    assertWithinLimit(records, 'Frekwencja');

    type Entry = {
      firstName: string;
      lastName: string;
      groups: Set<string>;
      total: number;
      present: number;
      late: number;
      absent: number;
      excused: number;
    };
    const byStudent = new Map<string, Entry>();

    for (const r of records) {
      let entry = byStudent.get(r.student.id);
      if (!entry) {
        entry = {
          firstName: r.student.firstName,
          lastName: r.student.lastName,
          groups: new Set(),
          total: 0,
          present: 0,
          late: 0,
          absent: 0,
          excused: 0,
        };
        byStudent.set(r.student.id, entry);
      }
      if (r.class.group?.name) entry.groups.add(r.class.group.name);
      entry.total++;
      if (r.status === AttendanceStatus.PRESENT) entry.present++;
      else if (r.status === AttendanceStatus.LATE) entry.late++;
      else if (r.status === AttendanceStatus.ABSENT) entry.absent++;
      else if (r.status === AttendanceStatus.EXCUSED) entry.excused++;
    }

    const entries = Array.from(byStudent.values()).sort((a, b) =>
      `${a.lastName} ${a.firstName}`.localeCompare(
        `${b.lastName} ${b.firstName}`,
        'pl',
      ),
    );

    const columns: ReportColumn[] = [
      { header: 'Uczeń', key: 'student', type: 'text' },
      { header: 'Grupy', key: 'groups', type: 'text' },
      { header: 'Zajęć', key: 'total', type: 'number' },
      {
        header: ATTENDANCE_STATUS_LABEL.PRESENT,
        key: 'present',
        type: 'number',
      },
      { header: ATTENDANCE_STATUS_LABEL.LATE, key: 'late', type: 'number' },
      { header: ATTENDANCE_STATUS_LABEL.ABSENT, key: 'absent', type: 'number' },
      { header: 'Usprawiedl.', key: 'excused', type: 'number' },
      { header: 'Frekwencja', key: 'rate', type: 'percent' },
    ];

    const rows = entries.map((e) => ({
      student: `${e.firstName} ${e.lastName}`,
      groups: Array.from(e.groups).join(', '),
      total: e.total,
      present: e.present,
      late: e.late,
      absent: e.absent,
      excused: e.excused,
      rate:
        e.total > 0 ? Math.round(((e.present + e.late) / e.total) * 100) : 0,
    }));

    const sum = entries.reduce(
      (acc, e) => {
        acc.total += e.total;
        acc.present += e.present;
        acc.late += e.late;
        acc.absent += e.absent;
        acc.excused += e.excused;
        return acc;
      },
      { total: 0, present: 0, late: 0, absent: 0, excused: 0 },
    );

    const summaries: SummaryRow[] = [
      {
        label: `RAZEM (${entries.length} uczniów)`,
        values: {
          total: sum.total,
          present: sum.present,
          late: sum.late,
          absent: sum.absent,
          excused: sum.excused,
          rate:
            sum.total > 0
              ? Math.round(((sum.present + sum.late) / sum.total) * 100)
              : 0,
        },
      },
    ];

    const filters = await this.buildFilterLines({
      from,
      to,
      studentId,
      groupId,
    });

    const workbook = new Workbook();
    buildReportSheet(
      workbook,
      'Frekwencja',
      columns,
      rows,
      { title: 'Raport frekwencji', filters },
      summaries,
    );

    return { workbook, filename: this.filename('frekwencja') };
  }

  // ── Uczniowie / użytkownicy ─────────────────────────────────────────
  async studentsReport(query: ReportStudentsDto): Promise<GeneratedReport> {
    const { role, search, isMinor } = query;

    const where: Record<string, unknown> = { erasedAt: null };
    if (role) where.role = role;
    if (isMinor !== undefined) where.isMinor = isMinor;
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const users = await this.prisma.user.findMany({
      where,
      select: {
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        role: true,
        isMinor: true,
        isActive: true,
        createdAt: true,
        asStudent: {
          select: {
            parent: { select: { firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { lastName: 'asc' },
      take: MAX_REPORT_ROWS + 1,
    });
    assertWithinLimit(users, 'Uczniowie');

    const columns: ReportColumn[] = [
      { header: 'Imię', key: 'firstName', type: 'text' },
      { header: 'Nazwisko', key: 'lastName', type: 'text' },
      { header: 'Email', key: 'email', type: 'text' },
      { header: 'Rola', key: 'role', type: 'text' },
      { header: 'Telefon', key: 'phone', type: 'text' },
      { header: 'Niepełnoletni', key: 'isMinor', type: 'text' },
      { header: 'Rodzic', key: 'parent', type: 'text' },
      { header: 'Aktywny', key: 'isActive', type: 'text' },
      { header: 'Utworzono', key: 'createdAt', type: 'date' },
    ];

    const rows = users.map((u) => {
      const parent = u.asStudent[0]?.parent;
      return {
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        role: ROLE_LABEL[u.role],
        phone: u.phone ?? '—',
        isMinor: u.isMinor ? 'Tak' : 'Nie',
        parent: parent ? `${parent.firstName} ${parent.lastName}` : '—',
        isActive: u.isActive ? 'Tak' : 'Nie',
        createdAt: u.createdAt,
      };
    });

    const summaries: SummaryRow[] = [
      { label: `RAZEM (${users.length})`, values: {} },
    ];

    const filters = await this.buildFilterLines({
      role: role ? ROLE_LABEL[role] : undefined,
      isMinor,
      search,
    });

    const workbook = new Workbook();
    buildReportSheet(
      workbook,
      'Uczniowie',
      columns,
      rows,
      { title: 'Raport uczniów', filters },
      summaries,
    );

    return { workbook, filename: this.filename('uczniowie') };
  }

  // ── Copy of one's own data (GDPR art. 15 and 20) ───────────────────
  /** Everything stored about the user and, for a parent, about their children. */
  async myDataReport(userId: string): Promise<GeneratedReport> {
    const children = await this.prisma.parentStudent.findMany({
      where: { parentId: userId },
      select: { studentId: true },
    });
    const people = await Promise.all(
      [userId, ...children.map((c) => c.studentId)].map((id) =>
        this.personalData(id),
      ),
    );

    const workbook = new Workbook();
    const addSheet = (
      name: string,
      columns: ReportColumn[],
      rows: Record<string, unknown>[],
    ) => {
      if (!rows.length) return;
      buildReportSheet(
        workbook,
        name,
        [{ header: 'Osoba', key: 'person' }, ...columns],
        rows,
        {
          title: `Moje dane: ${name.toLowerCase()}`,
          filters: ['Kopia danych zapisanych w aplikacji'],
        },
      );
    };

    addSheet(
      'Konto',
      [
        { header: 'E-mail lub login', key: 'email' },
        { header: 'Telefon', key: 'phone' },
        { header: 'Rola', key: 'role' },
        { header: 'Niepełnoletni', key: 'isMinor' },
        { header: 'Rodzic', key: 'parents' },
        { header: 'Konto utworzono', key: 'createdAt' },
        { header: 'Otwarte sesje', key: 'sessions', type: 'number' },
        { header: 'Błędne logowania', key: 'failedLogins', type: 'number' },
      ],
      people.map((p) => p.account),
    );
    addSheet(
      'Grupy',
      [
        { header: 'Grupa', key: 'group' },
        { header: 'Od', key: 'joinedAt' },
        { header: 'Naliczanie od', key: 'billFrom' },
        { header: 'Należy teraz', key: 'isActive' },
      ],
      people.flatMap((p) => p.groups),
    );
    addSheet(
      'Zajęcia',
      [
        { header: 'Termin', key: 'scheduledAt' },
        { header: 'Zajęcia', key: 'title' },
        { header: 'Minuty', key: 'durationMin', type: 'number' },
        { header: 'Obecność', key: 'attendance' },
        { header: 'Notatka do obecności', key: 'note' },
        { header: 'Opis', key: 'description' },
        { header: 'Odwołane', key: 'cancelled' },
        { header: 'Powód odwołania', key: 'cancelReason' },
      ],
      people.flatMap((p) => p.classes),
    );
    addSheet(
      'Płatności',
      [
        { header: 'Opis', key: 'description' },
        { header: 'Kwota', key: 'amount', type: 'currency' },
        { header: 'Status', key: 'status' },
        { header: 'Termin', key: 'dueDate' },
        { header: 'Opłacono', key: 'paidAt' },
      ],
      people.flatMap((p) => p.payments),
    );
    addSheet(
      'Pozycje płatności',
      [
        { header: 'Płatność', key: 'payment' },
        { header: 'Pozycja', key: 'description' },
        { header: 'Data zajęć', key: 'classDate' },
        { header: 'Kwota', key: 'amount', type: 'currency' },
      ],
      people.flatMap((p) => p.items),
    );
    addSheet(
      'Powiadomienia',
      [
        { header: 'Wysłano', key: 'createdAt' },
        { header: 'Tytuł', key: 'title' },
        { header: 'Treść', key: 'body' },
      ],
      people.flatMap((p) => p.notifications),
    );
    addSheet(
      'Dodane materiały',
      [
        { header: 'Tytuł', key: 'title' },
        { header: 'Opis', key: 'description' },
        { header: 'Dodano', key: 'createdAt' },
      ],
      people.flatMap((p) => p.materials),
    );

    const today = new Date().toISOString().slice(0, 10);
    return { workbook, filename: `moje-dane-${today}.xlsx` };
  }

  private async personalData(id: string) {
    const [user, classes] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id },
        include: {
          _count: { select: { refreshTokens: true } },
          asStudent: {
            select: {
              consentAt: true,
              parent: { select: { firstName: true, lastName: true } },
            },
          },
          studentGroups: { include: { group: { select: { name: true } } } },
          payments: { orderBy: { dueDate: 'desc' } },
          paymentItems: {
            include: { payment: { select: { description: true } } },
            orderBy: { createdAt: 'desc' },
          },
          notifications: { orderBy: { createdAt: 'desc' } },
          uploadedMaterials: { orderBy: { createdAt: 'desc' } },
        },
      }),
      this.prisma.class.findMany({
        where: {
          OR: [
            { studentId: id },
            { attendances: { some: { studentId: id } } },
            { teacherId: id },
            { teacherId: null, group: { teacherId: id } },
          ],
        },
        include: {
          group: { select: { name: true } },
          attendances: { where: { studentId: id } },
        },
        orderBy: { scheduledAt: 'desc' },
      }),
    ]);

    const person = `${user.firstName} ${user.lastName}`;
    const yesNo = (value: boolean) => (value ? 'Tak' : 'Nie');
    const day = (date: Date | null) => date && formatPlDate(date);
    return {
      account: {
        person,
        email: user.email,
        phone: user.phone,
        role: ROLE_LABEL[user.role],
        isMinor: yesNo(user.isMinor),
        parents: user.asStudent
          .map(
            ({ parent, consentAt }) =>
              `${parent.firstName} ${parent.lastName} (${consentAt ? `zgoda na konto: ${formatPlDate(consentAt)}` : 'brak zgody na konto'})`,
          )
          .join(', '),
        createdAt: day(user.createdAt),
        sessions: user._count.refreshTokens,
        failedLogins: user.failedLoginAttempts,
      },
      groups: user.studentGroups.map((g) => ({
        person,
        group: g.group.name,
        joinedAt: day(g.joinedAt),
        billFrom: day(g.billFrom),
        isActive: yesNo(g.isActive),
      })),
      classes: classes.map((c) => {
        const attendance = c.attendances[0];
        const own = c.studentId === id;
        return {
          person,
          scheduledAt: formatPlDateTime(c.scheduledAt),
          // Staff may type a student's name here, so a teacher gets a neutral title
          title: own || attendance ? c.title : (c.group?.name ?? 'Zajęcia 1:1'),
          durationMin: c.durationMin,
          attendance: attendance && ATTENDANCE_STATUS_LABEL[attendance.status],
          note: attendance?.note,
          description: own ? c.description : null,
          cancelled: yesNo(c.status === ClassStatus.CANCELLED),
          cancelReason: own ? c.cancelReason : null,
        };
      }),
      payments: user.payments.map((p) => ({
        person,
        description: p.description,
        amount: Number(p.amount),
        status: PAYMENT_STATUS_LABEL[p.status],
        dueDate: day(p.dueDate),
        paidAt: day(p.paidAt),
      })),
      items: user.paymentItems.map((i) => ({
        person,
        payment: i.payment?.description ?? 'Do odliczenia od następnej',
        description: i.description,
        classDate: day(i.classDate),
        amount: Number(i.amount),
      })),
      notifications: user.notifications.map((n) => ({
        person,
        createdAt: formatPlDateTime(n.createdAt),
        title: n.title,
        body: n.body,
      })),
      materials: user.uploadedMaterials.map((m) => ({
        person,
        title: m.title,
        description: m.description,
        createdAt: day(m.createdAt),
      })),
    };
  }

  // ── Pomocnicze ──────────────────────────────────────────────────────
  private async buildFilterLines(opts: {
    from?: string;
    to?: string;
    status?: string;
    role?: string;
    search?: string;
    isMinor?: boolean;
    studentId?: string;
    groupId?: string;
  }): Promise<string[]> {
    const lines: string[] = [];
    if (opts.from) lines.push(`Od: ${this.fmtDate(opts.from)}`);
    if (opts.to) lines.push(`Do: ${this.fmtDate(opts.to)}`);
    if (opts.status) lines.push(`Status: ${opts.status}`);
    if (opts.role) lines.push(`Rola: ${opts.role}`);
    if (opts.isMinor !== undefined) {
      lines.push(`Niepełnoletni: ${opts.isMinor ? 'Tak' : 'Nie'}`);
    }
    if (opts.search) lines.push(`Szukaj: "${opts.search}"`);
    if (opts.studentId) {
      const s = await this.prisma.user.findUnique({
        where: { id: opts.studentId },
        select: { firstName: true, lastName: true },
      });
      lines.push(
        `Uczeń: ${s ? `${s.firstName} ${s.lastName}` : opts.studentId}`,
      );
    }
    if (opts.groupId) {
      const g = await this.prisma.group.findUnique({
        where: { id: opts.groupId },
        select: { name: true },
      });
      lines.push(`Grupa: ${g?.name ?? opts.groupId}`);
    }
    return lines;
  }

  private fmtDate(d: string): string {
    return new Date(d).toLocaleDateString('pl-PL');
  }

  private filename(slug: string): string {
    const today = new Date().toISOString().slice(0, 10);
    return `raport-${slug}-${today}.xlsx`;
  }
}
