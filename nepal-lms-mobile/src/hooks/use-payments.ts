import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapPayment } from '@/lib/data/adapters';
import { fetchPaymentProof, fetchPayments } from '@/lib/data/payments';
import type { Payment } from '@/types/lms';

export const paymentQueryKeys = {
  list: ['payments', 'list'] as const,
};

/** `GET /student/payments` — paginated (API-CONTRACT.md), so this is a FlashList backed by `useInfiniteQuery`, same shape as `useCatalogueCoursesQuery`. No documented server-side status filter — the screen's segmented control filters client-side across every loaded page. */
export function usePaymentsQuery() {
  return useInfiniteQuery<
    { items: Payment[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: Payment[]; nextPage: number | null }>,
    typeof paymentQueryKeys.list,
    number
  >({
    queryKey: paymentQueryKeys.list,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchPayments({ page: pageParam });
      return {
        items: response.data.map(mapPayment),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

/** Always mints a fresh signed URL — never reuse a cached one (CODING-STANDARDS.md). */
export function usePaymentProofMutation() {
  return useMutation<{ url: string }, NormalizedApiError, string>({
    mutationFn: async (paymentId: string) => ({ url: (await fetchPaymentProof(paymentId)).data.url }),
  });
}
