import type { Language, Level } from '@academy/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export interface GroupTeacher {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface GroupStudent {
  id: string;
  joinedAt: string;
  student: { id: string; firstName: string; lastName: string; email: string };
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  language: Language | null;
  level: Level | null;
  maxStudents: number;
  isActive: boolean;
  createdAt: string;
  teacher: GroupTeacher;
  _count: { students: number };
  schedules: GroupSchedule[];
}

export interface GroupDetail extends Group {
  students: GroupStudent[];
}

export interface GroupsResponse {
  data: Group[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface GroupQuery {
  search?: string;
  language?: Language;
  teacherId?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface GroupSchedule {
  id: string;
  dayOfWeek: number;
  startTime: string;
  durationMin: number;
  pricePerClass: string;
  effectiveFrom: string;
}

export interface GroupSchedulePayload {
  dayOfWeek: number;
  startTime: string;
  durationMin: number;
  pricePerClass: string;
  effectiveFrom?: string;
}

export interface CreateGroupPayload {
  name: string;
  description?: string;
  language?: Language;
  level?: Level;
  maxStudents?: number;
  teacherId: string;
  schedules?: GroupSchedulePayload[];
}

export interface UpdateGroupPayload extends Partial<CreateGroupPayload> {
  isActive?: boolean;
}

const GROUPS_KEY = 'groups';

export function useGroups(query: GroupQuery = {}) {
  return useQuery<GroupsResponse>({
    queryKey: [GROUPS_KEY, query],
    queryFn: () => api.get<GroupsResponse>('/groups', { params: query }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
}

export function useGroup(id: string) {
  return useQuery<GroupDetail>({
    queryKey: [GROUPS_KEY, id],
    queryFn: () => api.get<GroupDetail>(`/groups/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateGroupPayload) =>
      api.post<Group>('/groups', payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: [GROUPS_KEY] }),
  });
}

export function useUpdateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: UpdateGroupPayload & { id: string }) =>
      api.patch<Group>(`/groups/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [GROUPS_KEY] });
      // Classes embed group name and teacher — stale without this
      void qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });
}

export function useDeleteGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/groups/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [GROUPS_KEY] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}

export function useAddStudentToGroup() {
  const qc = useQueryClient();
  return useMutation({
    /** `billFrom` (YYYY-MM-DD): first charged day; charged from now on when missing. */
    mutationFn: ({ groupId, studentId, billFrom }: { groupId: string; studentId: string; billFrom?: string }) =>
      api.post(`/groups/${groupId}/students/${studentId}`, { billFrom }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [GROUPS_KEY] });
      // Student's profile includes studentGroups — must refresh after membership change
      void qc.invalidateQueries({ queryKey: ['users'] });
      // Zajęcia ucznia wynikają z jego grup
      void qc.invalidateQueries({ queryKey: ['classes'] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}

export function useRemoveStudentFromGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, studentId }: { groupId: string; studentId: string }) =>
      api.delete(`/groups/${groupId}/students/${studentId}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [GROUPS_KEY] });
      void qc.invalidateQueries({ queryKey: ['users'] });
      void qc.invalidateQueries({ queryKey: ['classes'] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}

export function useAddGroupSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, ...payload }: GroupSchedulePayload & { groupId: string }) =>
      api.post<GroupSchedule>(`/groups/${groupId}/schedule`, payload).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: [GROUPS_KEY] }),
  });
}

export function useRemoveGroupSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, scheduleId }: { groupId: string; scheduleId: string }) =>
      api.delete(`/groups/${groupId}/schedule/${scheduleId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [GROUPS_KEY] }),
  });
}

export function useGenerateClasses() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, year, month }: { groupId: string; year: number; month: number }) =>
      api
        .post<{ created: number; classes: { id: string; scheduledAt: string }[] }>(
          `/groups/${groupId}/generate-classes`,
          null,
          { params: { year, month } },
        )
        .then((r) => r.data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['classes'] });
      void qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}
