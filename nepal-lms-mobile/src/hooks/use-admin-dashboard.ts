import { useQuery } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminDashboard } from '@/lib/data/adapters';
import { fetchAdminDashboard } from '@/lib/data/admin';
import type { AdminDashboard } from '@/types/lms';

export const adminDashboardQueryKeys = {
  summary: ['admin', 'dashboard', 'summary'] as const,
};

/**
 * `GET /admin/dashboard` (`Admin\DashboardController::__invoke()`) — one
 * call returns metrics, service health, the last 10 audit entries, the
 * go-live readiness checklist, and the (always-fresh) attention feed
 * together, so a single query covers the whole screen.
 */
export function useAdminDashboardQuery() {
  return useQuery<AdminDashboard, NormalizedApiError>({
    queryKey: adminDashboardQueryKeys.summary,
    queryFn: async () => mapAdminDashboard((await fetchAdminDashboard()).data),
  });
}
