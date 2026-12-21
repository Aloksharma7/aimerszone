import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapReceipt } from '@/lib/data/adapters';
import { downloadReceipt, fetchReceipt, fetchReceipts } from '@/lib/data/receipts';
import type { Receipt } from '@/types/lms';

export const receiptQueryKeys = {
  list: ['receipts', 'list'] as const,
  detail: (receiptId: string) => ['receipt', receiptId, 'detail'] as const,
};

/** `GET /student/receipts` — paginated (API-CONTRACT.md), so this is a FlashList backed by `useInfiniteQuery`, same shape as `usePaymentsQuery`. */
export function useReceiptsQuery() {
  return useInfiniteQuery<
    { items: Receipt[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: Receipt[]; nextPage: number | null }>,
    typeof receiptQueryKeys.list,
    number
  >({
    queryKey: receiptQueryKeys.list,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchReceipts({ page: pageParam });
      return {
        items: response.data.map(mapReceipt),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

/** `GET /student/receipts/{receiptId}` — 404s (not 403) if it isn't this student's own receipt. */
export function useReceiptQuery(receiptId: string | undefined) {
  return useQuery<Receipt, NormalizedApiError>({
    queryKey: receiptQueryKeys.detail(receiptId ?? ''),
    queryFn: async () => mapReceipt((await fetchReceipt(receiptId as string)).data),
    enabled: Boolean(receiptId),
  });
}

/** Always mints a fresh signed URL — never reuse a cached one (CODING-STANDARDS.md). */
export function useDownloadReceiptMutation() {
  return useMutation<{ url: string; filename: string }, NormalizedApiError, string>({
    mutationFn: async (receiptId: string) => {
      const response = await downloadReceipt(receiptId);
      return { url: response.data.url, filename: response.data.filename };
    },
  });
}
