import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapStaffPaymentSubmission } from '@/lib/data/adapters';
import {
  createStaffPaymentSubmission,
  fetchStaffPaymentProof,
  fetchStaffPaymentSubmission,
  fetchStaffPaymentSubmissions,
  notifyStaffPaymentStudent,
  type CreateStaffPaymentSubmissionPayload,
} from '@/lib/data/staff';
import type { StaffPaymentSubmission } from '@/types/lms';

export const staffPaymentQueryKeys = {
  list: (status: string) => ['staff', 'payment-submissions', 'list', status] as const,
  detail: (paymentId: string) => ['staff', 'payment-submissions', 'detail', paymentId] as const,
};

/** `GET /staff/payment-submissions` — payments this staff member has captured, status-filterable, paginated. Not the accounting review queue. */
export function useStaffPaymentSubmissionsQuery(status: string) {
  return useInfiniteQuery<
    { items: StaffPaymentSubmission[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: StaffPaymentSubmission[]; nextPage: number | null }>,
    ReturnType<typeof staffPaymentQueryKeys.list>,
    number
  >({
    queryKey: staffPaymentQueryKeys.list(status),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchStaffPaymentSubmissions({ status: status || undefined, page: pageParam });
      return {
        items: response.data.map(mapStaffPaymentSubmission),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export function useStaffPaymentSubmissionQuery(paymentId: string | undefined) {
  return useQuery<StaffPaymentSubmission, NormalizedApiError>({
    queryKey: staffPaymentQueryKeys.detail(paymentId ?? ''),
    queryFn: async () => mapStaffPaymentSubmission((await fetchStaffPaymentSubmission(paymentId as string)).data),
    enabled: Boolean(paymentId),
  });
}

export type StaffPaymentSubmissionCreateResult = { id: string; status: string };

/**
 * `POST /staff/payment-submissions` — the enroll flow's terminal step.
 * Submitting never grants access by itself; a flagged submission still
 * falls through to the normal accounting queue. Invalidates the list here
 * plus the student's own enrollment/payment history isn't fetched from
 * this portal, so no further cross-invalidation is needed.
 */
export function useCreateStaffPaymentSubmissionMutation() {
  const queryClient = useQueryClient();
  return useMutation<StaffPaymentSubmissionCreateResult, NormalizedApiError, CreateStaffPaymentSubmissionPayload>({
    mutationFn: async (payload) => {
      const response = await createStaffPaymentSubmission(payload);
      return { id: response.data.id, status: response.data.status };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff', 'payment-submissions'] });
    },
  });
}

/** Always mints a fresh signed URL — never reuse a cached one (CODING-STANDARDS.md). */
export function useStaffPaymentProofMutation() {
  return useMutation<{ url: string }, NormalizedApiError, string>({
    mutationFn: async (paymentId: string) => ({ url: (await fetchStaffPaymentProof(paymentId)).data.url }),
  });
}

/** `POST /staff/payment-submissions/{payment}/notify` — records that the student was chased; no state change. */
export function useNotifyStaffPaymentMutation(paymentId: string) {
  return useMutation<{ notified: boolean }, NormalizedApiError, string | undefined>({
    mutationFn: async (note) => (await notifyStaffPaymentStudent(paymentId, note)).data,
  });
}
