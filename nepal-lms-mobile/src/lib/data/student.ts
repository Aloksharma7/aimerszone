/**
 * One function per API area, called only from `src/hooks/*` — never a raw
 * fetch in a component (CODING-STANDARDS.md). Dashboard-area calls live
 * here; see `course.ts` and `catalogue.ts` for the Courses-area calls that
 * followed this same pattern.
 */
import { apiFetch } from '@/lib/api/client';

import type { ApiDashboardResponse } from './api-dtos';

export function fetchDashboardSummary() {
  return apiFetch<ApiDashboardResponse>('/student/dashboard');
}
