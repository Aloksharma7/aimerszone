import { useQuery } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapStaffPaymentSubmission, mapStaffStudent } from '@/lib/data/adapters';
import { fetchStaffPaymentSubmissions, fetchStaffStudents } from '@/lib/data/staff';
import type { StaffDashboard } from '@/types/lms';

/**
 * There is no `Staff\DashboardController` on the backend (confirmed against
 * `routes/api.php`'s `staff` prefix group) — this composes a dashboard
 * client-side from the first page of two real, already-scoped endpoints:
 * `GET /staff/students` (for the total-students metric and a "recent
 * students" preview) and `GET /staff/payment-submissions` (for a "captured
 * payments" preview). This deliberately does NOT attempt a "pending
 * accounting review" count — that view belongs to `payments.review`
 * permission staff may not hold (a different portal, `/accounting/*`); the
 * payment-submissions list below only ever shows what staff's own
 * `payments.view` permission already grants them, same as the real web
 * app's staff dashboard composes it.
 */
export const staffDashboardQueryKeys = {
  summary: ['staff', 'dashboard', 'summary'] as const,
};

export function useStaffDashboardQuery() {
  return useQuery<StaffDashboard, NormalizedApiError>({
    queryKey: staffDashboardQueryKeys.summary,
    queryFn: async () => {
      const [students, payments] = await Promise.all([
        fetchStaffStudents({ page: 1 }),
        fetchStaffPaymentSubmissions({ page: 1 }),
      ]);
      return {
        totalStudents: students.meta.total,
        recentStudents: students.data.slice(0, 5).map(mapStaffStudent),
        recentPaymentSubmissions: payments.data.slice(0, 5).map(mapStaffPaymentSubmission),
      };
    },
  });
}
