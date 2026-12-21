import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminUserActionResult, mapAdminUserCreateResult, mapAdminUserDetail, mapAdminUserSummary } from '@/lib/data/adapters';
import {
  archiveAdminUser,
  createAdminUser,
  fetchAdminUser,
  fetchAdminUsers,
  submitAdminUserAction,
  updateAdminUser,
  type CreateAdminUserPayload,
  type UpdateAdminUserPayload,
} from '@/lib/data/admin';
import type { ApiAdminUserActionType } from '@/lib/data/api-dtos';
import type { AdminUserActionResult, AdminUserCreateResult, AdminUserDetail, AdminUserSummary } from '@/types/lms';

export const adminUserQueryKeys = {
  list: (q: string, role: string, status: string) => ['admin', 'users', 'list', q, role, status] as const,
  detail: (userId: string) => ['admin', 'users', 'detail', userId] as const,
};

/**
 * `GET /admin/users` — searchable (`q`), role- and status-filterable,
 * paginated. All three filters are part of the query key so changing any
 * of them starts its own fresh paged result rather than appending onto a
 * stale one, same pattern as `useStaffStudentsQuery`.
 */
export function useAdminUsersQuery(q: string, role: string, status: string) {
  return useInfiniteQuery<
    { items: AdminUserSummary[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: AdminUserSummary[]; nextPage: number | null }>,
    ReturnType<typeof adminUserQueryKeys.list>,
    number
  >({
    queryKey: adminUserQueryKeys.list(q, role, status),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchAdminUsers({ q: q || undefined, role: role || undefined, status: status || undefined, page: pageParam });
      return {
        items: response.data.map(mapAdminUserSummary),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export function useAdminUserQuery(userId: string | undefined) {
  return useQuery<AdminUserDetail, NormalizedApiError>({
    queryKey: adminUserQueryKeys.detail(userId ?? ''),
    queryFn: async () => mapAdminUserDetail((await fetchAdminUser(userId as string)).data),
    enabled: Boolean(userId),
  });
}

/** `POST /admin/users` — invalidates every users list so the new account shows up wherever it's currently being browsed. */
export function useCreateAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation<AdminUserCreateResult, NormalizedApiError, CreateAdminUserPayload>({
    mutationFn: async (payload) => mapAdminUserCreateResult((await createAdminUser(payload)).data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

/** `PATCH /admin/users/{user}` — identity/role edits, separate from the lifecycle `action()` endpoint below. */
export function useUpdateAdminUserMutation(userId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, NormalizedApiError, UpdateAdminUserPayload>({
    mutationFn: async (payload) => (await updateAdminUser(userId, payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminUserQueryKeys.detail(userId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users', 'list'] });
    },
  });
}

/** `POST /admin/users/{user}/actions/{action}` — password-reset | revoke-sessions | mfa-reset | suspend | reactivate. */
export function useAdminUserActionMutation(userId: string) {
  const queryClient = useQueryClient();
  return useMutation<AdminUserActionResult, NormalizedApiError, { action: ApiAdminUserActionType; reason?: string }>({
    mutationFn: async ({ action, reason }) => mapAdminUserActionResult((await submitAdminUserAction(userId, action, reason)).data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminUserQueryKeys.detail(userId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users', 'list'] });
    },
  });
}

/** `DELETE /admin/users/{user}` — archive, not a real delete. */
export function useArchiveAdminUserMutation(userId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, string | undefined>({
    mutationFn: async (reason) => archiveAdminUser(userId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}
