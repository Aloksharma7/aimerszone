/**
 * `/student/receipts` — API-CONTRACT.md's "Payments (list) and Receipts"
 * section. Paginated list + a single-receipt detail lookup (scoped
 * through the payment's user_id — 404s, not 403, for another student's
 * receipt id); the download endpoint mints a fresh signed URL every call,
 * never cache it.
 */
import { apiFetch } from '@/lib/api/client';

import type { ApiReceiptDownloadResponse, ApiReceiptListResponse, ApiReceiptResponse } from './api-dtos';

export function fetchReceipts(params: { page?: number } = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiReceiptListResponse>(`/student/receipts${suffix}`);
}

export function fetchReceipt(receiptId: string) {
  return apiFetch<ApiReceiptResponse>(`/student/receipts/${receiptId}`);
}

/** Always mints a fresh signed URL — never reuse a cached one (CODING-STANDARDS.md). */
export function downloadReceipt(receiptId: string) {
  return apiFetch<ApiReceiptDownloadResponse>(`/student/receipts/${receiptId}/download`, { method: 'POST' });
}
