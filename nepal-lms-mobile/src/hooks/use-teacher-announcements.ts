import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAnnouncement, mapTeacherBatch } from '@/lib/data/adapters';
import {
  createTeacherAnnouncement,
  fetchTeacherAnnouncements,
  fetchTeacherBatches,
  type CreateTeacherAnnouncementPayload,
} from '@/lib/data/teacher';
import type { Announcement, TeacherBatchSummary } from '@/types/lms';

export const teacherAnnouncementQueryKeys = {
  list: ['teacher', 'announcements', 'list'] as const,
};

/** `GET /teacher/announcements` — paginated (`Teacher\AnnouncementController::index()`), so a FlashList backed by `useInfiniteQuery`, same shape as the student Receipts/Payments screens. */
export function useTeacherAnnouncementsQuery() {
  return useInfiniteQuery<
    { items: Announcement[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: Announcement[]; nextPage: number | null }>,
    typeof teacherAnnouncementQueryKeys.list,
    number
  >({
    queryKey: teacherAnnouncementQueryKeys.list,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchTeacherAnnouncements({ page: pageParam });
      return {
        items: response.data.map(mapAnnouncement),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export const teacherBatchQueryKeys = {
  list: ['teacher', 'batches', 'list'] as const,
};

/** `GET /teacher/batches` — the composer's batch picker; a teacher can only address batches they teach, enforced server-side too. */
export function useTeacherBatchesQuery() {
  return useQuery<TeacherBatchSummary[], NormalizedApiError>({
    queryKey: teacherBatchQueryKeys.list,
    queryFn: async () => (await fetchTeacherBatches()).data.map(mapTeacherBatch),
  });
}

export type CreateAnnouncementResult = {
  id: string;
};

/** `POST /teacher/announcements` — 201 with `{ id }`. Invalidates the list so the new row (with its server-computed `summary`/`published_at`) shows up via a real refetch rather than a locally-guessed optimistic row. */
export function useCreateTeacherAnnouncementMutation() {
  const queryClient = useQueryClient();
  return useMutation<CreateAnnouncementResult, NormalizedApiError, CreateTeacherAnnouncementPayload>({
    mutationFn: async (payload) => (await createTeacherAnnouncement(payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teacherAnnouncementQueryKeys.list });
    },
  });
}
