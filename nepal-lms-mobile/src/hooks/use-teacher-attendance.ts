import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapTeacherAttendanceDetail, mapTeacherAttendanceOverview } from '@/lib/data/adapters';
import {
  fetchTeacherAttendanceOverview,
  fetchTeacherAttendanceSession,
  finalizeTeacherAttendance,
  reopenTeacherAttendance,
  saveTeacherAttendance,
  type TeacherAttendanceParticipantInput,
} from '@/lib/data/teacher';
import type { TeacherAttendanceDetail, TeacherAttendanceOverview } from '@/types/lms';

export const teacherAttendanceQueryKeys = {
  overview: ['teacher', 'attendance', 'overview'] as const,
  detail: (sessionId: string) => ['teacher', 'attendance', 'detail', sessionId] as const,
};

/** `GET /teacher/attendance` — sessions with a register still to review/finalize, plus the metrics strip. */
export function useTeacherAttendanceOverviewQuery() {
  return useQuery<TeacherAttendanceOverview, NormalizedApiError>({
    queryKey: teacherAttendanceQueryKeys.overview,
    queryFn: async () => mapTeacherAttendanceOverview((await fetchTeacherAttendanceOverview()).data),
  });
}

export function useTeacherAttendanceSessionQuery(sessionId: string | undefined) {
  return useQuery<TeacherAttendanceDetail, NormalizedApiError>({
    queryKey: teacherAttendanceQueryKeys.detail(sessionId ?? ''),
    queryFn: async () => mapTeacherAttendanceDetail((await fetchTeacherAttendanceSession(sessionId as string)).data),
    enabled: Boolean(sessionId),
  });
}

function useInvalidateTeacherAttendance(sessionId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: teacherAttendanceQueryKeys.overview });
    void queryClient.invalidateQueries({ queryKey: teacherAttendanceQueryKeys.detail(sessionId) });
    void queryClient.invalidateQueries({ queryKey: ['teacher', 'classes'] });
    void queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard'] });
  };
}

/** `PUT /teacher/classes/{sessionId}/attendance` — saves a draft, register stays open. */
export function useSaveTeacherAttendanceMutation(sessionId: string) {
  const invalidate = useInvalidateTeacherAttendance(sessionId);
  return useMutation<{ saved: number }, NormalizedApiError, TeacherAttendanceParticipantInput[]>({
    mutationFn: async (participants) => (await saveTeacherAttendance(sessionId, participants)).data,
    onSuccess: () => invalidate(),
  });
}

/**
 * `POST /teacher/classes/{sessionId}/attendance/finalize` — closes the
 * register. The screen is expected to guard against calling this while any
 * participant is still `review` (the backend also enforces it with a `422
 * attendance_undecided` naming the count, surfaced as-is if it slips through).
 */
export function useFinalizeTeacherAttendanceMutation(sessionId: string) {
  const invalidate = useInvalidateTeacherAttendance(sessionId);
  return useMutation<{ finalized: boolean }, NormalizedApiError, TeacherAttendanceParticipantInput[]>({
    mutationFn: async (participants) => (await finalizeTeacherAttendance(sessionId, participants)).data,
    onSuccess: () => invalidate(),
  });
}

/** `POST /teacher/classes/{sessionId}/attendance/reopen` — administrative override, requires a 10-500 char reason. */
export function useReopenTeacherAttendanceMutation(sessionId: string) {
  const invalidate = useInvalidateTeacherAttendance(sessionId);
  return useMutation<{ reopened: boolean }, NormalizedApiError, string>({
    mutationFn: async (reason) => (await reopenTeacherAttendance(sessionId, reason)).data,
    onSuccess: () => invalidate(),
  });
}
