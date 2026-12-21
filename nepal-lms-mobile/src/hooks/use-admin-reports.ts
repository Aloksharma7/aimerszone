import { useQuery } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { fetchAdminAcademicReport, fetchAdminEnrollmentReport, fetchAdminFinanceReport } from '@/lib/data/admin';
import type { ApiAdminAcademicReportRow, ApiAdminEnrollmentReportRow, ApiAdminFinanceReportRow } from '@/lib/data/api-dtos';

export const adminReportsQueryKeys = {
  academic: ['admin', 'reports', 'academic'] as const,
  enrollments: ['admin', 'reports', 'enrollments'] as const,
  finance: ['admin', 'reports', 'finance'] as const,
};

/**
 * `GET /admin/reports/academic` — flat, unpaginated, one row per batch. No
 * adapter: `ReportController::academic()` already emits camelCase keys by
 * hand, so `ApiAdminAcademicReportRow` doubles as the screen's own data type
 * (see `lib/data/adapters.ts`'s matching comment).
 */
export function useAdminAcademicReportQuery() {
  return useQuery<ApiAdminAcademicReportRow[], NormalizedApiError>({
    queryKey: adminReportsQueryKeys.academic,
    queryFn: async () => (await fetchAdminAcademicReport()).data,
  });
}

/** `GET /admin/reports/enrollments` — defaults to the last 6 months, oldest-to-newest as the backend built it. */
export function useAdminEnrollmentReportQuery() {
  return useQuery<ApiAdminEnrollmentReportRow[], NormalizedApiError>({
    queryKey: adminReportsQueryKeys.enrollments,
    queryFn: async () => (await fetchAdminEnrollmentReport()).data,
  });
}

/** `GET /admin/reports/finance` — defaults to the last 30 days, already most-recent-first server-side. */
export function useAdminFinanceReportQuery() {
  return useQuery<ApiAdminFinanceReportRow[], NormalizedApiError>({
    queryKey: adminReportsQueryKeys.finance,
    queryFn: async () => (await fetchAdminFinanceReport()).data,
  });
}
