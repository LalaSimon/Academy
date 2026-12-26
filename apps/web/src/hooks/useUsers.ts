import type { ClassStatus, Role, Language, Level } from '@academy/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

export interface ParentRef {
  id: string;
  firstName: string;
  lastName: string;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  isMinor: boolean;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  // Obecne na liście (findAll) — powiązania rodzic-uczeń; pusta tablica dla nie-uczniów
  asStudent?: { consentAt: string | null; parent: ParentRef & { email?: string; phone?: string | null } }[];
  asParent?: { student: ParentRef }[];
  studentGroups?: { group: { id: string; name: string } }[];
  /** Tylko zaległe. */
  payments?: { amount: string }[];
}

export interface UserDetail extends User {
  studentGroups: { group: { id: string; name: string; language: Language | null } }[];
  asParent: { consentAt: string | null; student: { id: string; firstName: string; lastName: string; isMinor: boolean } }[];
  asStudent: { consentAt: string | null; parent: { id: string; firstName: string; lastName: string } }[];
}

export interface UsersResponse {
  data: User[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface UserQuery {
  role?: User['role'];
  search?: string;
  isMinor?: boolean;
  unassigned?: boolean;
  page?: number;
  limit?: number;
}

export interface ParentData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: User['role'];
  isMinor?: boolean;
  phone?: string;
  parentData?: ParentData;
  existingParentId?: string;
}

export interface UpdateUserPayload {
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: User['role'];
  isMinor?: boolean;
  phone?: string;
  isActive?: boolean;
}

/** Cannot log in until they open the link from the e-mail. Children log in without it. */
export const isUnconfirmed = (u: User) => !u.emailVerified && !u.isMinor;

const USERS_KEY = 'users';

export function useUsers(query: UserQuery = {}) {
  return useQuery<UsersResponse>({
    queryKey: [USERS_KEY, query],
    queryFn: () =>
      api.get<UsersResponse>('/users', { params: query }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
}

export function useUser(id: string) {
  return useQuery<UserDetail>({
    queryKey: [USERS_KEY, id],
    queryFn: () => api.get<UserDetail>(`/users/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export interface TeacherStats {
  overall: { total: number; completed: number; cancelled: number; scheduled: number; hours: number };
  byMonth: { year: number; month: number; total: number; completed: number; hours: number }[];
  byGroup: { group: { id: string; name: string; language: Language | null; level: Level | null }; total: number; completed: number; hours: number }[];
  classes: { id: string; title: string; scheduledAt: string; durationMin: number; status: ClassStatus; group: { id: string; name: string } }[];
}

export function useTeacherStats(teacherId: string, range?: { from?: string; to?: string }) {
  return useQuery<TeacherStats>({
    queryKey: [USERS_KEY, teacherId, 'stats', range],
    queryFn: () =>
      api
        .get<TeacherStats>(`/users/${teacherId}/stats`, { params: { from: range?.from, to: range?.to } })
        .then((r) => r.data),
    enabled: !!teacherId,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUserPayload) =>
      api.post<User>('/users', payload).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [USERS_KEY] }),
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: UpdateUserPayload & { id: string }) =>
      api.patch<User>(`/users/${id}`, payload).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [USERS_KEY] }),
  });
}

export function useSendConfirmation() {
  return useMutation({
    mutationFn: (id: string) => api.post(`/auth/resend-verification/${id}`),
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [USERS_KEY] }),
  });
}

export function useLinkParentStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ parentId, studentId }: { parentId: string; studentId: string }) =>
      api.post(`/users/${parentId}/students/${studentId}`).then((r) => r.data),
    // Link dotyka listy oraz detali obu kont (asStudent/asParent) — invaliduj cały klucz
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [USERS_KEY] }),
  });
}

export function useUnlinkParentStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ parentId, studentId }: { parentId: string; studentId: string }) =>
      api.delete(`/users/${parentId}/students/${studentId}`).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [USERS_KEY] }),
  });
}
