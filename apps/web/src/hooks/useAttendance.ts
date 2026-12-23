import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { ClassStatus } from './useClasses';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

/** `status: null` = uczeń jeszcze niezaznaczony (nie ma wpisu w bazie). */
export interface AttendanceRecord {
  id: string | null;
  status: AttendanceStatus | null;
  note: string | null;
  markedAt: string | null;
  student: { id: string; firstName: string | null; lastName: string | null; email: string };
}

export interface AttendanceItem {
  studentId: string;
  status: AttendanceStatus;
  note?: string;
}

export interface StudentStats {
  overall: {
    total: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    attendanceRate: number;
  };
  byGroup: {
    group: { id: string; name: string; language: string | null; level: string | null };
    total: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    attendanceRate: number;
  }[];
  history: {
    status: AttendanceStatus;
    markedAt: string;
    /** `group` jest puste dla zajęć 1:1. */
    class: { id: string; title: string; scheduledAt: string; group: { id: string; name: string } | null };
  }[];
}

const ATTENDANCE_KEY = 'attendance';

export function useClassAttendance(classId: string) {
  return useQuery<AttendanceRecord[]>({
    queryKey: [ATTENDANCE_KEY, classId],
    queryFn: () => api.get<AttendanceRecord[]>('/attendance', { params: { classId } }).then((r) => r.data),
    enabled: !!classId,
  });
}

export function useBulkUpdateAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ classId, items }: { classId: string; items: AttendanceItem[] }) =>
      api.patch<AttendanceRecord[]>('/attendance/bulk', { classId, items }).then((r) => r.data),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: [ATTENDANCE_KEY, vars.classId] });
      // Student stats depend on attendance records — invalidate all cached student stats
      void qc.invalidateQueries({ queryKey: [ATTENDANCE_KEY, 'student'] });
      void qc.invalidateQueries({ queryKey: [ATTENDANCE_KEY, 'recent'] });
      // Lista zajęć niesie liczbę zaznaczonych uczniów
      void qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

export interface GroupAttendance {
  id: string;
  name: string;
  classes: { id: string; scheduledAt: string; status: ClassStatus; attendanceRate: number | null }[];
}

/** Frekwencja grup na ostatnich 6 zajęciach (tylko admin). */
export function useRecentGroupAttendance() {
  return useQuery<GroupAttendance[]>({
    queryKey: [ATTENDANCE_KEY, 'recent'],
    queryFn: () => api.get<GroupAttendance[]>('/attendance/recent').then((r) => r.data),
  });
}

export function useStudentStats(studentId: string, range?: { from?: string; to?: string }) {
  return useQuery<StudentStats>({
    queryKey: [ATTENDANCE_KEY, 'student', studentId, range],
    queryFn: () =>
      api
        .get<StudentStats>(`/attendance/student/${studentId}`, {
          params: { from: range?.from, to: range?.to },
        })
        .then((r) => r.data),
    enabled: !!studentId,
  });
}
