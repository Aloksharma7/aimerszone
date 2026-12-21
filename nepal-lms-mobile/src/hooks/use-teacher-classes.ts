import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapTeacherClassSession, mapTeacherClassSessionDetail } from '@/lib/data/adapters';
import {
  cancelTeacherClass,
  createTeacherClass,
  createTeacherRecurringClasses,
  fetchTeacherClass,
  fetchTeacherClasses,
  publishTeacherClassFallback,
  rescheduleTeacherClass,
  type CreateTeacherClassPayload,
  type CreateTeacherRecurringClassesPayload,
  type FetchTeacherClassesParams,
  type PublishTeacherClassFallbackPayload,
  type RescheduleTeacherClassPayload,
} from '@/lib/data/teacher';
import type { TeacherClassSession, TeacherClassSessionDetail } from '@/types/lms';

export const teacherClassQueryKeys = {
  list: (filters: FetchTeacherClassesParams) => ['teacher', 'classes', 'list', filters] as const,
  detail: (sessionId: string) => ['teacher', 'classes', 'detail', sessionId] as const,
};

/** `GET /teacher/classes` — filterable (`batch_id`/`status`/`from`/`to`), paginated, `FlashList`-backed via `useInfiniteQuery`. */
export function useTeacherClassesQuery(filters: Omit<FetchTeacherClassesParams, 'page'> = {}) {
  return useInfiniteQuery<
    { items: TeacherClassSession[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: TeacherClassSession[]; nextPage: number | null }>,
    ReturnType<typeof teacherClassQueryKeys.list>,
    number
  >({
    queryKey: teacherClassQueryKeys.list(filters),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchTeacherClasses({ ...filters, page: pageParam });
      return {
        items: response.data.map(mapTeacherClassSession),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export function useTeacherClassQuery(sessionId: string | undefined) {
  return useQuery<TeacherClassSessionDetail, NormalizedApiError>({
    queryKey: teacherClassQueryKeys.detail(sessionId ?? ''),
    queryFn: async () => mapTeacherClassSessionDetail((await fetchTeacherClass(sessionId as string)).data),
    enabled: Boolean(sessionId),
  });
}

/** Every mutation below invalidates every teacher-classes list (any filter combination) plus the affected detail row and the dashboard, since a schedule/cancel/reschedule/fallback change can move a session in or out of "today"/"next" on the dashboard too. */
function useInvalidateTeacherClasses() {
  const queryClient = useQueryClient();
  return (sessionId?: string) => {
    void queryClient.invalidateQueries({ queryKey: ['teacher', 'classes'] });
    void queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['teacher', 'attendance'] });
    if (sessionId) void queryClient.invalidateQueries({ queryKey: teacherClassQueryKeys.detail(sessionId) });
  };
}

export function useCreateTeacherClassMutation() {
  const invalidate = useInvalidateTeacherClasses();
  return useMutation<{ id: string }, NormalizedApiError, CreateTeacherClassPayload>({
    mutationFn: async (payload) => (await createTeacherClass(payload)).data,
    onSuccess: () => invalidate(),
  });
}

export function useCreateTeacherRecurringClassesMutation() {
  const invalidate = useInvalidateTeacherClasses();
  return useMutation<
    { created: number; skippedPast: number; firstAt: string; lastAt: string },
    NormalizedApiError,
    CreateTeacherRecurringClassesPayload
  >({
    mutationFn: async (payload) => {
      const result = (await createTeacherRecurringClasses(payload)).data;
      return { created: result.created, skippedPast: result.skipped_past, firstAt: result.first_at, lastAt: result.last_at };
    },
    onSuccess: () => invalidate(),
  });
}

export function useCancelTeacherClassMutation(sessionId: string) {
  const invalidate = useInvalidateTeacherClasses();
  return useMutation<{ status: string }, NormalizedApiError, string>({
    mutationFn: async (reason) => (await cancelTeacherClass(sessionId, reason)).data,
    onSuccess: () => invalidate(sessionId),
  });
}

export function useRescheduleTeacherClassMutation(sessionId: string) {
  const invalidate = useInvalidateTeacherClasses();
  return useMutation<TeacherClassSession, NormalizedApiError, RescheduleTeacherClassPayload>({
    mutationFn: async (payload) => mapTeacherClassSession((await rescheduleTeacherClass(sessionId, payload)).data),
    onSuccess: () => invalidate(sessionId),
  });
}

export function usePublishTeacherClassFallbackMutation(sessionId: string) {
  const invalidate = useInvalidateTeacherClasses();
  return useMutation<{ fallbackActive: boolean }, NormalizedApiError, PublishTeacherClassFallbackPayload>({
    mutationFn: async (payload) => {
      const result = (await publishTeacherClassFallback(sessionId, payload)).data;
      return { fallbackActive: result.fallback_active };
    },
    onSuccess: () => invalidate(sessionId),
  });
}
