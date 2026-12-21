/**
 * `/public/courses` + `/student/enroll-free` — the catalogue/enrollment
 * slice of the "Courses" API area (API-CONTRACT.md's "Courses — catalogue
 * and enrollment" section). Public list/detail endpoints pass
 * `skipAuth: true` per CODING-STANDARDS.md.
 */
import { apiFetch } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/contracts';

import type { ApiCatalogueCourse, ApiEnrollFreeResponse } from './api-dtos';

export function fetchCatalogueCourses(params: { page?: number; q?: string } = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.q) query.set('q', params.q);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiPaginatedResponse<ApiCatalogueCourse>>(`/public/courses${suffix}`, { skipAuth: true });
}

export function fetchCatalogueCourse(slug: string) {
  return apiFetch<ApiResponse<ApiCatalogueCourse>>(`/public/courses/${slug}`, { skipAuth: true });
}

export function enrollFree(batchId: string) {
  return apiFetch<ApiEnrollFreeResponse>('/student/enroll-free', { method: 'POST', body: { batch_id: batchId } });
}
