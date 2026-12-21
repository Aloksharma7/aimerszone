import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapStaffStudent, mapStaffStudentCreateResult, mapStaffSupportActionResult } from '@/lib/data/adapters';
import {
  createStaffStudent,
  fetchStaffStudent,
  fetchStaffStudents,
  submitStaffSupportAction,
  type CreateStaffStudentPayload,
  type StaffSupportActionInput,
} from '@/lib/data/staff';
import type { StaffStudent, StaffStudentCreateResult, StaffSupportActionResult } from '@/types/lms';

export const staffStudentQueryKeys = {
  list: (q: string, status: string) => ['staff', 'students', 'list', q, status] as const,
  detail: (studentId: string) => ['staff', 'students', 'detail', studentId] as const,
};

/**
 * `GET /staff/students` — searchable (`q`) and status-filterable, paginated.
 * `q`/`status` are part of the query key so a new search term or filter
 * starts its own fresh paged result instead of appending onto a stale one,
 * same pattern as `useCatalogueCoursesQuery`.
 */
export function useStaffStudentsQuery(q: string, status: string) {
  return useInfiniteQuery<
    { items: StaffStudent[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: StaffStudent[]; nextPage: number | null }>,
    ReturnType<typeof staffStudentQueryKeys.list>,
    number
  >({
    queryKey: staffStudentQueryKeys.list(q, status),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchStaffStudents({ q: q || undefined, status: status || undefined, page: pageParam });
      return {
        items: response.data.map(mapStaffStudent),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export function useStaffStudentQuery(studentId: string | undefined) {
  return useQuery<StaffStudent, NormalizedApiError>({
    queryKey: staffStudentQueryKeys.detail(studentId ?? ''),
    queryFn: async () => mapStaffStudent((await fetchStaffStudent(studentId as string)).data),
    enabled: Boolean(studentId),
  });
}

/** `POST /staff/students` — invalidates every students list so the new row shows up wherever it's currently being browsed. */
export function useCreateStaffStudentMutation() {
  const queryClient = useQueryClient();
  return useMutation<StaffStudentCreateResult, NormalizedApiError, CreateStaffStudentPayload>({
    mutationFn: async (payload) => mapStaffStudentCreateResult((await createStaffStudent(payload)).data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff', 'students'] });
    },
  });
}

/** `POST /staff/students/{student}/support-actions` — password-reset | contact-correction | revoke-sessions, each audited with a required reason. */
export function useStaffSupportActionMutation(studentId: string) {
  return useMutation<StaffSupportActionResult, NormalizedApiError, StaffSupportActionInput>({
    mutationFn: async (payload) => mapStaffSupportActionResult((await submitStaffSupportAction(studentId, payload)).data),
  });
}
