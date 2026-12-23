import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export type ClassStatus = 'SCHEDULED' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';

export interface ClassGroup {
  id: string;
  name: string;
  language: string | null;
  level: string | null;
  teacher: { id: string; firstName: string | null; lastName: string | null };
  _count: { students: number };
}

export interface ClassTeacher {
  id: string;
  firstName: string | null;
  lastName: string | null;
}

export interface Class {
  id: string;
  title: string;
  description: string | null;
  scheduledAt: string;
  durationMin: number;
  meetLink: string | null;
  status: ClassStatus;
  cancelReason: string | null;
  createdAt: string;
  group: ClassGroup | null;
  student: ClassTeacher | null;
  teacher: ClassTeacher | null;
  batchId: string | null;
  _count: { attendances: number };
}

export interface ClassDetail extends Class {
  attendances: {
    id: string;
    status: string;
    student: { id: string; firstName: string | null; lastName: string | null };
  }[];
}

export interface ClassesResponse {
  data: Class[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ClassQuery {
  groupId?: string;
  studentId?: string;
  teacherId?: string;
  status?: ClassStatus;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface CreateClassPayload {
  title: string;
  description?: string;
  scheduledAt: string;
  durationMin?: number;
  meetLink?: string;
  groupId?: string;
  studentId?: string;
  teacherId?: string;
  pricePerClass?: string;
}

export interface UpdateClassPayload extends Partial<Omit<CreateClassPayload, 'groupId'>> {
  status?: ClassStatus;
  cancelReason?: string;
}

const CLASSES_KEY = 'classes';

export function useClasses(query: ClassQuery = {}) {
  return useQuery<ClassesResponse>({
    queryKey: [CLASSES_KEY, query],
    queryFn: () => api.get<ClassesResponse>('/classes', { params: query }).then((r) => r.data),
  });
}

export function useClass(id: string) {
  return useQuery<ClassDetail>({
    queryKey: [CLASSES_KEY, id],
    queryFn: () => api.get<ClassDetail>(`/classes/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useCreateClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateClassPayload) =>
      api.post<Class>('/classes', payload).then((r) => r.data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CLASSES_KEY] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

export function useUpdateClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: UpdateClassPayload & { id: string }) =>
      api.patch<Class>(`/classes/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CLASSES_KEY] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
      // Class title/scheduledAt appear in teacher stats and attendance history
      void qc.invalidateQueries({ queryKey: ['users'] });
      void qc.invalidateQueries({ queryKey: ['attendance', 'student'] });
    },
  });
}

export function useUpdateClassStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, cancelReason }: { id: string; status: ClassStatus; cancelReason?: string }) =>
      api.patch<Class>(`/classes/${id}/status`, { status, cancelReason }).then((r) => r.data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['attendance', 'recent'] });
      void qc.invalidateQueries({ queryKey: [CLASSES_KEY] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
      // COMPLETED status change directly affects teacher stats (hours, completed count)
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

export interface UpdateBatchPayload {
  title?: string;
  description?: string;
  teacherId?: string;
  durationMin?: number;
  meetLink?: string;
  scheduledAtTemplate?: string;
}

export function useUpdateBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ batchId, ...payload }: UpdateBatchPayload & { batchId: string }) =>
      api.patch<Class[]>(`/classes/batch/${batchId}`, payload).then((r) => r.data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CLASSES_KEY] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
      void qc.invalidateQueries({ queryKey: ['users'] });
      void qc.invalidateQueries({ queryKey: ['attendance', 'student'] });
    },
  });
}

export function useDeleteBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (batchId: string) => api.delete(`/classes/batch/${batchId}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CLASSES_KEY] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

export function useDeleteClass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/classes/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CLASSES_KEY] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}
