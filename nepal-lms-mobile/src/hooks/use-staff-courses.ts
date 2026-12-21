import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapStaffCourseDetail, mapStaffCourseListItem, mapStaffPaymentMethod } from '@/lib/data/adapters';
import { fetchStaffCourse, fetchStaffCourses, fetchStaffPaymentMethods } from '@/lib/data/staff';
import type { StaffCourseDetail, StaffCourseListItem, StaffPaymentMethod } from '@/types/lms';

export const staffCourseQueryKeys = {
  list: (q: string) => ['staff', 'courses', 'list', q] as const,
  detail: (courseId: string) => ['staff', 'courses', 'detail', courseId] as const,
};

/** `GET /staff/courses` — the enroll flow's course picker, searchable. */
export function useStaffCoursesQuery(q: string) {
  return useInfiniteQuery<
    { items: StaffCourseListItem[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: StaffCourseListItem[]; nextPage: number | null }>,
    ReturnType<typeof staffCourseQueryKeys.list>,
    number
  >({
    queryKey: staffCourseQueryKeys.list(q),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchStaffCourses({ q: q || undefined, page: pageParam });
      return {
        items: response.data.map(mapStaffCourseListItem),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

/** `GET /staff/courses/{course}` — includes the full batch list, the enroll flow's batch-picker source once a course is chosen. */
export function useStaffCourseQuery(courseId: string | undefined) {
  return useQuery<StaffCourseDetail, NormalizedApiError>({
    queryKey: staffCourseQueryKeys.detail(courseId ?? ''),
    queryFn: async () => mapStaffCourseDetail((await fetchStaffCourse(courseId as string)).data),
    enabled: Boolean(courseId),
  });
}

/** `GET /public/payment-methods` — the enroll flow's payment-method chip picker; not paginated, small fixed set. */
export function useStaffPaymentMethodsQuery() {
  return useQuery<StaffPaymentMethod[], NormalizedApiError>({
    queryKey: ['staff', 'payment-methods'] as const,
    queryFn: async () => (await fetchStaffPaymentMethods()).data.map(mapStaffPaymentMethod),
  });
}
