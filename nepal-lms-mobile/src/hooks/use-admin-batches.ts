import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminBatch } from '@/lib/data/adapters';
import {
  archiveAdminBatch,
  createAdminBatch,
  fetchAdminBatch,
  fetchAdminBatches,
  restoreAdminBatch,
  updateAdminBatch,
  type FetchAdminBatchesParams,
  type UpsertAdminBatchPayload,
} from '@/lib/data/admin';
import type { AdminBatch, AdminBatchCreateResult, AdminBatchUpdateResult } from '@/types/lms';

export const adminBatchQueryKeys = {
  list: (status: string, courseId: string) => ['admin', 'batches', 'list', status, courseId] as const,
  detail: (batchId: string) => ['admin', 'batches', 'detail', batchId] as const,
};

/**
 * `GET /admin/batches` — status- and course-filterable, paginated via
 * `FlashList` + `useInfiniteQuery`. Both filters are part of the query key
 * so changing either starts its own fresh paged result, same pattern as
 * `useAdminCoursesQuery`.
 */
export function useAdminBatchesQuery(status: string, courseId: string) {
  return useInfiniteQuery<
    { items: AdminBatch[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: AdminBatch[]; nextPage: number | null }>,
    ReturnType<typeof adminBatchQueryKeys.list>,
    number
  >({
    queryKey: adminBatchQueryKeys.list(status, courseId),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchAdminBatches({
        status: (status || undefined) as FetchAdminBatchesParams['status'],
        courseId: courseId || undefined,
        page: pageParam,
      });
      return {
        items: response.data.map(mapAdminBatch),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export function useAdminBatchQuery(batchId: string | undefined) {
  return useQuery<AdminBatch, NormalizedApiError>({
    queryKey: adminBatchQueryKeys.detail(batchId ?? ''),
    queryFn: async () => mapAdminBatch((await fetchAdminBatch(batchId as string)).data),
    enabled: Boolean(batchId),
  });
}

/** `POST /admin/batches` — invalidates every batches list so the new batch shows up wherever it's currently being browsed. */
export function useCreateAdminBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation<AdminBatchCreateResult, NormalizedApiError, UpsertAdminBatchPayload>({
    mutationFn: async (payload) => (await createAdminBatch(payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'batches', 'list'] });
    },
  });
}

/** `PATCH /admin/batches/{batch}` — only the fields the caller actually passes are sent. */
export function useUpdateAdminBatchMutation(batchId: string) {
  const queryClient = useQueryClient();
  return useMutation<AdminBatchUpdateResult, NormalizedApiError, UpsertAdminBatchPayload>({
    mutationFn: async (payload) => (await updateAdminBatch(batchId, payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminBatchQueryKeys.detail(batchId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'batches', 'list'] });
    },
  });
}

/** `DELETE /admin/batches/{batch}` — archive, not a real delete. `409 batch_in_use` / `batch_has_pending_payments`. */
export function useArchiveAdminBatchMutation(batchId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, void>({
    mutationFn: async () => archiveAdminBatch(batchId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'batches'] });
    },
  });
}

/**
 * `POST /admin/batches/{batch}/restore`. Takes the batch id as the mutate
 * argument, not a hook parameter — same reasoning as
 * `useRestoreAdminCourseMutation`: its only real caller is the Batches
 * list's "Archived" filter, restoring whichever row's button was tapped.
 * `show()`/`update()` both resolve against the non-trashed scope, so an
 * archived batch's own detail screen would 404 before a restore button
 * placed there could ever be reached.
 */
export function useRestoreAdminBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, string>({
    mutationFn: async (batchId) => restoreAdminBatch(batchId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'batches'] });
    },
  });
}
