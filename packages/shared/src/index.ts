/**
 * Values, Polish names and limits used by both the web app and the API.
 *
 * The database (`schema.prisma`) is the source of truth; the API test
 * `shared-enums.spec.ts` fails when the values here differ from it.
 *
 * The API runs this file directly (Node strips the types), so only syntax that
 * disappears with the types is allowed: no `enum`, no parameter properties.
 */

export const Role = {
  ADMIN: 'ADMIN',
  TEACHER: 'TEACHER',
  STUDENT: 'STUDENT',
  PARENT: 'PARENT',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Administrator',
  TEACHER: 'Nauczyciel',
  STUDENT: 'Uczeń',
  PARENT: 'Rodzic',
};

export const ClassStatus = {
  SCHEDULED: 'SCHEDULED',
  ONGOING: 'ONGOING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type ClassStatus = (typeof ClassStatus)[keyof typeof ClassStatus];

export const AttendanceStatus = {
  PRESENT: 'PRESENT',
  ABSENT: 'ABSENT',
  LATE: 'LATE',
  EXCUSED: 'EXCUSED',
} as const;
export type AttendanceStatus = (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

export const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: 'Obecny',
  ABSENT: 'Nieobecny',
  LATE: 'Spóźniony',
  EXCUSED: 'Usprawiedliwiony',
};

export const PaymentStatus = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE',
  REFUNDED: 'REFUNDED',
  CANCELLED: 'CANCELLED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: 'Oczekuje',
  PAID: 'Zapłacone',
  OVERDUE: 'Zaległe',
  REFUNDED: 'Zwrot',
  CANCELLED: 'Anulowane',
};

export const MaterialType = {
  PDF: 'PDF',
  VIDEO: 'VIDEO',
  AUDIO: 'AUDIO',
  IMAGE: 'IMAGE',
  LINK: 'LINK',
  OTHER: 'OTHER',
} as const;
export type MaterialType = (typeof MaterialType)[keyof typeof MaterialType];

export const MATERIAL_TYPE_LABEL: Record<MaterialType, string> = {
  PDF: 'PDF',
  VIDEO: 'Wideo',
  AUDIO: 'Audio',
  IMAGE: 'Obraz',
  LINK: 'Link',
  OTHER: 'Inny plik',
};

export const NotificationType = {
  CLASS_REMINDER: 'CLASS_REMINDER',
  PAYMENT_REMINDER: 'PAYMENT_REMINDER',
  CLASS_CANCELLED: 'CLASS_CANCELLED',
  ATTENDANCE_ALERT: 'ATTENDANCE_ALERT',
  GENERAL: 'GENERAL',
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

export const Language = {
  ENGLISH: 'ENGLISH',
} as const;
export type Language = (typeof Language)[keyof typeof Language];

export const LANGUAGE_LABEL: Record<Language, string> = {
  ENGLISH: 'Angielski',
};

export const Level = {
  A1: 'A1',
  A2: 'A2',
  B1: 'B1',
  B2: 'B2',
  C1: 'C1',
  C2: 'C2',
} as const;
export type Level = (typeof Level)[keyof typeof Level];

/** "Angielski, B2"; empty when the group has neither. */
export const courseLabel = (group: { language: Language | null; level: Level | null }): string =>
  [group.language && LANGUAGE_LABEL[group.language], group.level].filter(Boolean).join(', ');

export const MAX_UPLOAD_MB = 50;

/** Monthly payments are due on this day of the month… */
export const PAYMENT_DUE_DAY = 14;
/** …but never sooner than this after they are issued. */
export const MIN_DAYS_TO_PAY = 7;
/** The reminder quotes the amount, so from then on a payment no longer grows. */
export const PAYMENT_REMINDER_DAYS = 3;

/** Why a person cannot be erased yet. Sent by `DELETE /users/:id` with 409. */
export const EraseBlocker = {
  OWN_ACCOUNT: 'OWN_ACCOUNT',
  IN_GROUP: 'IN_GROUP',
  LEADS_GROUP: 'LEADS_GROUP',
  UPCOMING_CLASSES: 'UPCOMING_CLASSES',
  UNSETTLED_PAYMENTS: 'UNSETTLED_PAYMENTS',
  HAS_CHILDREN: 'HAS_CHILDREN',
} as const;
export type EraseBlocker = (typeof EraseBlocker)[keyof typeof EraseBlocker];

export const ERASE_BLOCKER_LABEL: Record<EraseBlocker, string> = {
  OWN_ACCOUNT: 'To Twoje konto.',
  IN_GROUP: 'Wypisz tę osobę z grup.',
  LEADS_GROUP: 'Przekaż grupy innemu nauczycielowi.',
  UPCOMING_CLASSES: 'Odwołaj nadchodzące zajęcia albo zmień ich nauczyciela.',
  UNSETTLED_PAYMENTS: 'Rozlicz otwarte płatności i kwoty do odliczenia.',
  HAS_CHILDREN: 'Najpierw usuń konta dzieci albo odłącz je w profilu rodzica.',
};

/** For anything sent to error tracking: addresses are personal data. */
export const maskEmails = (text: string): string =>
  text.replace(/[^\s@"'<>(),;:]+@[^\s@"'<>(),;:]+/g, '[email]');
