/**
 * `/student/payments` — API-CONTRACT.md's "Payments (list) and Receipts"
 * section. Paginated list; the proof endpoint mints a fresh signed view
 * link to the student's own uploaded evidence (never cache it).
 */
import { apiFetch } from '@/lib/api/client';

import type { ApiPaymentListResponse, ApiPaymentProofResponse } from './api-dtos';

export function fetchPayments(params: { page?: number } = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiPaymentListResponse>(`/student/payments${suffix}`);
}

/** Always mints a fresh signed URL — never reuse a cached one (CODING-STANDARDS.md). 404s if no proof is on file. */
export function fetchPaymentProof(paymentId: string) {
  return apiFetch<ApiPaymentProofResponse>(`/student/payments/${paymentId}/proof`, { method: 'POST' });
}
