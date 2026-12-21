import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import {
  decideAccountingPayment,
  fetchAccountingPayment,
  fetchAccountingPaymentProof,
  fetchAccountingPayments,
} from '@/lib/data/accounting';
import { mapAccountingPaymentDetail, mapAccountingPaymentQueueItem } from '@/lib/data/adapters';
import type {
  AccountingPaymentDecision,
  AccountingPaymentDecisionResult,
  AccountingPaymentDetail,
  AccountingPaymentQueueItem,
} from '@/types/lms';

export const accountingPaymentQueryKeys = {
  list: (status: string, q: string) => ['accounting', 'payments', 'list', status, q] as const,
  detail: (paymentId: string) => ['accounting', 'payments', 'detail', paymentId] as const,
};

/**
 * `GET /accounting/payments` — status-filterable and searchable, paginated
 * via `FlashList` + `useInfiniteQuery`. `status`/`q` are part of the query
 * key so a new filter or search term starts its own fresh paged result
 * instead of appending onto a stale one, same pattern as
 * `useStaffStudentsQuery`.
 */
export function useAccountingPaymentsQuery(status: string, q: string) {
  return useInfiniteQuery<
    { items: AccountingPaymentQueueItem[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: AccountingPaymentQueueItem[]; nextPage: number | null }>,
    ReturnType<typeof accountingPaymentQueryKeys.list>,
    number
  >({
    queryKey: accountingPaymentQueryKeys.list(status, q),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchAccountingPayments({ status: status || undefined, q: q || undefined, page: pageParam });
      return {
        items: response.data.map(mapAccountingPaymentQueueItem),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export function useAccountingPaymentQuery(paymentId: string | undefined) {
  return useQuery<AccountingPaymentDetail, NormalizedApiError>({
    queryKey: accountingPaymentQueryKeys.detail(paymentId ?? ''),
    queryFn: async () => mapAccountingPaymentDetail((await fetchAccountingPayment(paymentId as string)).data),
    enabled: Boolean(paymentId),
  });
}

/** Always mints a fresh signed URL — never reuse a cached one (CODING-STANDARDS.md). */
export function useAccountingPaymentProofMutation() {
  return useMutation<{ url: string }, NormalizedApiError, string>({
    mutationFn: async (paymentId: string) => ({ url: (await fetchAccountingPaymentProof(paymentId)).data.url }),
  });
}

/**
 * `POST /accounting/payments/{payment}/decision` — the one endpoint that
 * turns money into access. Invalidates the whole queue (every status/search
 * combination) plus this payment's own detail cache, so navigating back
 * shows the decided state everywhere it's visible.
 */
export function useAccountingPaymentDecisionMutation(paymentId: string) {
  const queryClient = useQueryClient();
  return useMutation<AccountingPaymentDecisionResult, NormalizedApiError, { decision: AccountingPaymentDecision; reason?: string }>({
    mutationFn: async (payload) => (await decideAccountingPayment(paymentId, payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['accounting', 'payments'] });
    },
  });
}
