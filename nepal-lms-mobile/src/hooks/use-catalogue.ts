import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapCatalogueCourse } from '@/lib/data/adapters';
import { enrollFree, fetchCatalogueCourses } from '@/lib/data/catalogue';
import { courseQueryKeys } from '@/hooks/use-courses';
import { dashboardQueryKeys } from '@/hooks/use-dashboard';
import type { CatalogueCourse } from '@/types/lms';

export const catalogueQueryKeys = {
  list: (q: string) => ['catalogue', 'list', q] as const,
};

/** `GET /public/courses` — paginated, so this is the one FlashList in scope backed by `useInfiniteQuery` rather than a plain bounded list. */
export function useCatalogueCoursesQuery(q: string) {
  return useInfiniteQuery<
    { items: CatalogueCourse[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: CatalogueCourse[]; nextPage: number | null }>,
    ReturnType<typeof catalogueQueryKeys.list>,
    number
  >({
    queryKey: catalogueQueryKeys.list(q),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchCatalogueCourses({ page: pageParam, q: q || undefined });
      return {
        items: response.data.map(mapCatalogueCourse),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

/**
 * `POST /student/enroll-free` — invalidates the student's own course list
 * and the dashboard summary (both now include the new enrollment), never a
 * blanket refetch.
 */
export function useEnrollFreeMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ enrollmentId: string; courseTitle: string }, NormalizedApiError, string>({
    mutationFn: async (batchId: string) => {
      const response = await enrollFree(batchId);
      return { enrollmentId: response.data.enrollment_id, courseTitle: response.data.course_title };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseQueryKeys.list });
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.summary });
    },
  });
}
