import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapTeacherDashboard } from '@/lib/data/adapters';
import { fetchTeacherDashboard, startTeacherClass } from '@/lib/data/teacher';
import type { TeacherDashboard } from '@/types/lms';

/**
 * BUILD-LOG-PHASE1.md §4.4 pattern, teacher portal's Dashboard tab — see
 * `src/hooks/use-dashboard.ts` for the student-side reference this mirrors.
 */
export const teacherDashboardQueryKeys = {
  summary: ['teacher', 'dashboard', 'summary'] as const,
};

export function useTeacherDashboardQuery() {
  return useQuery<TeacherDashboard, NormalizedApiError>({
    queryKey: teacherDashboardQueryKeys.summary,
    queryFn: async () => mapTeacherDashboard((await fetchTeacherDashboard()).data),
  });
}

export type TeacherClassStartResult = {
  redirectUrl: string;
  studentsNotified: boolean;
};

/**
 * `POST /teacher/classes/{sessionId}/start` — only call when the session's
 * `canStart && startAvailable` are both true (the endpoint re-checks and
 * 409s `start_window_closed` regardless, but the button should never be
 * reachable in that state to begin with). Invalidates the dashboard since
 * the session's status/attendance state just changed server-side.
 */
export function useStartTeacherClassMutation() {
  const queryClient = useQueryClient();
  return useMutation<TeacherClassStartResult, NormalizedApiError, string>({
    mutationFn: async (sessionId: string) => {
      const response = await startTeacherClass(sessionId);
      return { redirectUrl: response.data.redirect_url, studentsNotified: response.data.students_notified };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: teacherDashboardQueryKeys.summary });
    },
  });
}
