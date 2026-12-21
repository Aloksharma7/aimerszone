import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapStaffEnrollment, mapStaffEnrollmentDetail } from '@/lib/data/adapters';
import { cancelStaffEnrollment, fetchStaffEnrollment, fetchStaffEnrollments } from '@/lib/data/staff';
import type { StaffEnrollmentDetail, StaffEnrollmentSummary } from '@/types/lms';

export const staffEnrollmentQueryKeys = {
  list: (status: string) => ['staff', 'enrollments', 'list', status] as const,
  detail: (enrollmentId: string) => ['staff', 'enrollments', 'detail', enrollmentId] as const,
};

/** `GET /staff/enrollments` — filterable by `status`, paginated. */
export function useStaffEnrollmentsQuery(status: string) {
  return useInfiniteQuery<
    { items: StaffEnrollmentSummary[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: StaffEnrollmentSummary[]; nextPage: number | null }>,
    ReturnType<typeof staffEnrollmentQueryKeys.list>,
    number
  >({
    queryKey: staffEnrollmentQueryKeys.list(status),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchStaffEnrollments({ status: status || undefined, page: pageParam });
      return {
        items: response.data.map(mapStaffEnrollment),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export function useStaffEnrollmentQuery(enrollmentId: string | undefined) {
  return useQuery<StaffEnrollmentDetail, NormalizedApiError>({
    queryKey: staffEnrollmentQueryKeys.detail(enrollmentId ?? ''),
    queryFn: async () => mapStaffEnrollmentDetail((await fetchStaffEnrollment(enrollmentId as string)).data),
    enabled: Boolean(enrollmentId),
  });
}

/**
 * `POST /staff/enrollments/{enrollment}/cancel` — 409 `already_cancelled` if
 * already cancelled (surfaced via `NormalizedApiError.code`, not parsed from
 * `message`). Invalidates both the list and this one detail entry.
 */
export function useCancelStaffEnrollmentMutation(enrollmentId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, string>({
    mutationFn: async (reason: string) => cancelStaffEnrollment(enrollmentId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff', 'enrollments'] });
    },
  });
}
