import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import {
  completeAccountingRefund,
  fetchAccountingAdjustments,
  fetchAccountingReceipts,
  fetchAccountingRefunds,
  storeAccountingAdjustment,
  storeAccountingRefund,
} from '@/lib/data/accounting';
import { mapAccountingAdjustmentList, mapAccountingReceiptList, mapAccountingRefundList } from '@/lib/data/adapters';
import type {
  AccountingAdjustmentList,
  AccountingAdjustmentType,
  AccountingReceiptList,
  AccountingRefundList,
  AccountingRefundStatus,
} from '@/types/lms';

export const accountingLedgerQueryKeys = {
  adjustmentsList: () => ['accounting', 'adjustments', 'list'] as const,
  refundsList: () => ['accounting', 'refunds', 'list'] as const,
  receiptsList: () => ['accounting', 'receipts', 'list'] as const,
};

/**
 * `GET /accounting/adjustments` — unlike the payment queue, this isn't
 * paginated (the backend caps it at `perPage(100)` with no page param), so
 * a plain `useQuery` is enough; no `useInfiniteQuery`/`FlashList` paging.
 */
export function useAccountingAdjustmentsQuery() {
  return useQuery<AccountingAdjustmentList, NormalizedApiError>({
    queryKey: accountingLedgerQueryKeys.adjustmentsList(),
    queryFn: async () => mapAccountingAdjustmentList((await fetchAccountingAdjustments()).data),
  });
}

export type CreateAccountingAdjustmentInput = {
  paymentId: string;
  type: AccountingAdjustmentType;
  amountNpr: number;
  reason: string;
  authorizationReference: string;
};

/** `POST /accounting/adjustments` — invalidates the adjustments list on success so the new row shows up immediately. */
export function useCreateAccountingAdjustmentMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, NormalizedApiError, CreateAccountingAdjustmentInput>({
    mutationFn: async (input) =>
      (
        await storeAccountingAdjustment({
          payment_id: input.paymentId,
          type: input.type,
          amount_npr: input.amountNpr,
          reason: input.reason,
          authorization_reference: input.authorizationReference,
        })
      ).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: accountingLedgerQueryKeys.adjustmentsList() });
    },
  });
}

/**
 * `GET /accounting/refunds` — same single-shot `{ items, metrics }` shape as
 * adjustments. There is no `GET /accounting/refunds/{id}` show endpoint on
 * the backend (confirmed against `routes/api.php`), so the detail screen
 * reuses this same cached list and finds its row by id rather than fetching
 * its own detail payload.
 */
export function useAccountingRefundsQuery() {
  return useQuery<AccountingRefundList, NormalizedApiError>({
    queryKey: accountingLedgerQueryKeys.refundsList(),
    queryFn: async () => mapAccountingRefundList((await fetchAccountingRefunds()).data),
  });
}

export type CreateAccountingRefundInput = {
  paymentId: string;
  amountNpr: number;
  reason: string;
  method?: string;
  reference?: string;
};

/** `POST /accounting/refunds` — invalidates the refunds list on success so the new "requested" row shows up immediately. */
export function useCreateAccountingRefundMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string; status: AccountingRefundStatus }, NormalizedApiError, CreateAccountingRefundInput>({
    mutationFn: async (input) =>
      (
        await storeAccountingRefund({
          payment_id: input.paymentId,
          amount_npr: input.amountNpr,
          reason: input.reason,
          method: input.method,
          reference: input.reference,
        })
      ).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: accountingLedgerQueryKeys.refundsList() });
    },
  });
}

export type CompleteAccountingRefundInput = {
  reference?: string;
  method?: string;
  note?: string;
};

/**
 * `POST /accounting/refunds/{refund}/complete` — invalidates both the
 * refunds list (status flips `requested` -> `processed`) and the payment
 * queue (a fully-refunded payment's linked enrollment can be revoked as a
 * side effect on the backend, which the payment detail screen would want to
 * reflect on next visit).
 */
export function useCompleteAccountingRefundMutation(refundId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ status: AccountingRefundStatus }, NormalizedApiError, CompleteAccountingRefundInput>({
    mutationFn: async (input) => (await completeAccountingRefund(refundId, input)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: accountingLedgerQueryKeys.refundsList() });
      void queryClient.invalidateQueries({ queryKey: ['accounting', 'payments'] });
    },
  });
}

/**
 * `GET /accounting/receipts` — `receipts.view`-gated, institution-wide,
 * read-only. Same non-paginated `{ items, metrics }` single-shot shape as
 * adjustments/refunds above, so a plain `useQuery` is enough here too.
 */
export function useAccountingReceiptsQuery() {
  return useQuery<AccountingReceiptList, NormalizedApiError>({
    queryKey: accountingLedgerQueryKeys.receiptsList(),
    queryFn: async () => mapAccountingReceiptList((await fetchAccountingReceipts()).data),
  });
}
