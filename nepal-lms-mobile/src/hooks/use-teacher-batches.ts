import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapTeacherBatch, mapTeacherBatchDetail, mapTeacherRecording, mapTeacherResourceFile, mapTeacherTestSummary } from '@/lib/data/adapters';
import { fetchTeacherBatch, fetchTeacherBatchList, fetchTeacherBatchRecordings, fetchTeacherBatchResources, fetchTeacherBatchTests } from '@/lib/data/teacher';
import type { TeacherBatchDetail, TeacherBatchSummary, TeacherRecording, TeacherResourceFile, TeacherTestSummary } from '@/types/lms';

/**
 * The Batches tab's own list — paginated (`GET /teacher/batches`), unlike
 * `useTeacherBatchesQuery` in `use-teacher-announcements.ts` which fetches a
 * single 100-row page for chip pickers. Kept as its own query key so this
 * screen's `FlashList` pagination and the composer's picker cache don't
 * fight over the same `useInfiniteQuery`/`useQuery` result shape.
 */
export const teacherBatchListQueryKeys = {
  list: ['teacher', 'batches', 'paginated-list'] as const,
  detail: (batchId: string) => ['teacher', 'batches', 'detail', batchId] as const,
  recordings: (batchId: string) => ['teacher', 'batches', 'recordings', batchId] as const,
  resources: (batchId: string) => ['teacher', 'batches', 'resources', batchId] as const,
  tests: (batchId: string) => ['teacher', 'batches', 'tests', batchId] as const,
};

export function useTeacherBatchListQuery() {
  return useInfiniteQuery<
    { items: TeacherBatchSummary[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: TeacherBatchSummary[]; nextPage: number | null }>,
    typeof teacherBatchListQueryKeys.list,
    number
  >({
    queryKey: teacherBatchListQueryKeys.list,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchTeacherBatchList({ page: pageParam });
      return {
        items: response.data.map(mapTeacherBatch),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

/** `GET /teacher/batches/{batchId}` — batch info, roster, and counts (`BatchController::show()`). */
export function useTeacherBatchDetailQuery(batchId: string | undefined) {
  return useQuery<TeacherBatchDetail, NormalizedApiError>({
    queryKey: teacherBatchListQueryKeys.detail(batchId ?? ''),
    queryFn: async () => mapTeacherBatchDetail((await fetchTeacherBatch(batchId as string)).data),
    enabled: Boolean(batchId),
  });
}

/**
 * `GET /teacher/batches/{batchId}/recordings` — read-only list reachable
 * from the batch detail's "Recordings" stat cell. Pasting/resyncing a
 * YouTube id stays a desktop-only authoring task; this app only views what
 * already exists.
 */
export function useTeacherBatchRecordingsQuery(batchId: string | undefined) {
  return useQuery<TeacherRecording[], NormalizedApiError>({
    queryKey: teacherBatchListQueryKeys.recordings(batchId ?? ''),
    queryFn: async () => (await fetchTeacherBatchRecordings(batchId as string)).data.map(mapTeacherRecording),
    enabled: Boolean(batchId),
  });
}

/** `GET /teacher/batches/{batchId}/resources` — read-only list reachable from the batch detail's "Resources" stat cell. Uploading stays a desktop-only task. */
export function useTeacherBatchResourcesQuery(batchId: string | undefined) {
  return useQuery<TeacherResourceFile[], NormalizedApiError>({
    queryKey: teacherBatchListQueryKeys.resources(batchId ?? ''),
    queryFn: async () => (await fetchTeacherBatchResources(batchId as string)).data.map(mapTeacherResourceFile),
    enabled: Boolean(batchId),
  });
}

/** `GET /teacher/batches/{batchId}/tests` — read-only list reachable from the batch detail's "Tests" stat cell. Building/grading a test stays a desktop-only task and has no screen here. */
export function useTeacherBatchTestsQuery(batchId: string | undefined) {
  return useQuery<TeacherTestSummary[], NormalizedApiError>({
    queryKey: teacherBatchListQueryKeys.tests(batchId ?? ''),
    queryFn: async () => (await fetchTeacherBatchTests(batchId as string)).data.map(mapTeacherTestSummary),
    enabled: Boolean(batchId),
  });
}
