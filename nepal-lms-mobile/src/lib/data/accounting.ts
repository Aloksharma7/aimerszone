/**
 * `/accounting/*` — the accountant's payment review queue. Verified directly
 * against `Api/V1/Accounting/PaymentController.php` and `routes/api.php`'s
 * `accounting` prefix group: `index`/`show`/`proof` are `payments.view`-gated,
 * `decide` (here `decideAccountingPayment`) is separately `payments.review`-gated.
 * Distinct from `lib/data/staff.ts`'s payment-submissions (staff capturing a
 * payment on a student's behalf) — same `role:staff` route gate, different
 * route prefix and permission. One function per API area, called only from
 * `src/hooks/use-accounting-payments.ts`, mirroring the pattern in
 * `lib/data/staff.ts`.
 */
import { apiFetch } from '@/lib/api/client';

import type {
  ApiAccountingAdjustmentCreateResponse,
  ApiAccountingAdjustmentListResponse,
  ApiAccountingAdjustmentPayload,
  ApiAccountingPaymentDecisionPayload,
  ApiAccountingPaymentDecisionResponse,
  ApiAccountingPaymentDetailResponse,
  ApiAccountingPaymentProofResponse,
  ApiAccountingPaymentQueueListResponse,
  ApiAccountingReceiptListResponse,
  ApiAccountingRefundCompletePayload,
  ApiAccountingRefundCompleteResponse,
  ApiAccountingRefundCreateResponse,
  ApiAccountingRefundListResponse,
  ApiAccountingRefundPayload,
} from './api-dtos';

export type FetchAccountingPaymentsParams = {
  status?: string;
  q?: string;
  page?: number;
};

/** `GET /accounting/payments` — status-filterable (`?status=`), searchable (`?q=`), paginated. */
export function fetchAccountingPayments(params: FetchAccountingPaymentsParams = {}) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.q) query.set('q', params.q);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiAccountingPaymentQueueListResponse>(`/accounting/payments${suffix}`);
}

/** `GET /accounting/payments/{payment}` — everything the accountant needs to decide, on one screen. */
export function fetchAccountingPayment(paymentId: string) {
  return apiFetch<ApiAccountingPaymentDetailResponse>(`/accounting/payments/${paymentId}`);
}

/** `POST /accounting/payments/{payment}/proof` — always mints a fresh signed URL, never reuse a cached one. */
export function fetchAccountingPaymentProof(paymentId: string) {
  return apiFetch<ApiAccountingPaymentProofResponse>(`/accounting/payments/${paymentId}/proof`, { method: 'POST' });
}

/**
 * `POST /accounting/payments/{payment}/decision` — the one endpoint that
 * turns money into access. `payments.review`-gated on the backend;
 * `payments.view` alone (the permission `index`/`show`/`proof` require) is
 * not enough to call this. `reason` is required unless `decision: 'approve'`.
 */
export function decideAccountingPayment(paymentId: string, payload: ApiAccountingPaymentDecisionPayload) {
  return apiFetch<ApiAccountingPaymentDecisionResponse>(`/accounting/payments/${paymentId}/decision`, {
    method: 'POST',
    body: payload,
  });
}

/**
 * `GET /accounting/adjustments` — `payments.view`-gated, returns `{ items,
 * metrics }` in one shot (capped at the backend's own `perPage(100)`, no
 * page param), unlike the paginated payment queue above.
 */
export function fetchAccountingAdjustments() {
  return apiFetch<ApiAccountingAdjustmentListResponse>('/accounting/adjustments');
}

/**
 * `POST /accounting/adjustments` — `payments.adjust`-gated. Only an
 * `approved` payment can be adjusted (`409 payment_not_approved`), and a
 * discount/waiver can't exceed what was actually paid (`409
 * adjustment_exceeds_payment`) — both surfaced verbatim by the caller.
 */
export function storeAccountingAdjustment(payload: ApiAccountingAdjustmentPayload) {
  return apiFetch<ApiAccountingAdjustmentCreateResponse>('/accounting/adjustments', {
    method: 'POST',
    body: payload,
  });
}

/** `GET /accounting/refunds` — `payments.view`-gated, same `{ items, metrics }` single-shot shape as adjustments. */
export function fetchAccountingRefunds() {
  return apiFetch<ApiAccountingRefundListResponse>('/accounting/refunds');
}

/**
 * `POST /accounting/refunds` — `payments.refund`-gated. Only an `approved`
 * payment can be refunded (`409 payment_not_approved`), and the refund
 * can't exceed what was actually paid (`409 refund_exceeds_payment`).
 */
export function storeAccountingRefund(payload: ApiAccountingRefundPayload) {
  return apiFetch<ApiAccountingRefundCreateResponse>('/accounting/refunds', {
    method: 'POST',
    body: payload,
  });
}

/**
 * `POST /accounting/refunds/{refund}/complete` — `payments.refund`-gated.
 * Marks a `requested` refund as actually paid out. `409 refund_not_pending`
 * means it's already processed; `403 self_completion_blocked` is a real,
 * intentional separation-of-duties rule (the requester can't also complete
 * it), not a bug — both surfaced verbatim by the caller.
 */
export function completeAccountingRefund(refundId: string, payload: ApiAccountingRefundCompletePayload) {
  return apiFetch<ApiAccountingRefundCompleteResponse>(`/accounting/refunds/${refundId}/complete`, {
    method: 'POST',
    body: payload,
  });
}

/**
 * `GET /accounting/receipts` — `receipts.view`-gated, institution-wide and
 * read-only. Same non-paginated `{ items, metrics }` single-shot shape as
 * adjustments/refunds (capped server-side at 100, no page param).
 */
export function fetchAccountingReceipts() {
  return apiFetch<ApiAccountingReceiptListResponse>('/accounting/receipts');
}
