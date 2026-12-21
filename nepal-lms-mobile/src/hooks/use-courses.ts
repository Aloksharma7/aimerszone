import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import {
  mapAnnouncement,
  mapClassJoinDestination,
  mapClassSession,
  mapEnrollment,
  mapRecording,
  mapResourceFile,
  mapSyllabusModule,
  mapTest,
} from '@/lib/data/adapters';
import {
  completeLesson,
  downloadResource,
  fetchCourseAnnouncements,
  fetchCourseClasses,
  fetchCourseRecordings,
  fetchCourseResources,
  fetchCourseSyllabus,
  fetchCourseTests,
  fetchEnrollment,
  fetchEnrollments,
  joinClass,
  markAnnouncementRead,
  playRecording,
} from '@/lib/data/course';
import { dashboardQueryKeys } from '@/hooks/use-dashboard';
import type {
  Announcement,
  ClassJoinDestination,
  ClassSession,
  EnrollmentSummary,
  Recording,
  ResourceFile,
  SyllabusModule,
  TestSummary,
} from '@/types/lms';

/**
 * Query-key ownership for the whole Courses API area — see
 * BUILD-LOG-PHASE1.md §4.4 / CODING-STANDARDS.md's state-management rules.
 * Every enrollment-scoped key is namespaced under `['course', enrollmentId, ...]`
 * so a mutation (lesson-complete, announcement-read) can invalidate exactly
 * the sub-resource it affects, never a blanket refetch.
 */
export const courseQueryKeys = {
  list: ['courses', 'list'] as const,
  detail: (enrollmentId: string) => ['course', enrollmentId, 'detail'] as const,
  classes: (enrollmentId: string) => ['course', enrollmentId, 'classes'] as const,
  recordings: (enrollmentId: string) => ['course', enrollmentId, 'recordings'] as const,
  resources: (enrollmentId: string) => ['course', enrollmentId, 'resources'] as const,
  syllabus: (enrollmentId: string) => ['course', enrollmentId, 'syllabus'] as const,
  tests: (enrollmentId: string) => ['course', enrollmentId, 'tests'] as const,
  announcements: (enrollmentId: string) => ['course', enrollmentId, 'announcements'] as const,
};

export function useEnrollmentsQuery() {
  return useQuery<EnrollmentSummary[], NormalizedApiError>({
    queryKey: courseQueryKeys.list,
    queryFn: async () => (await fetchEnrollments()).data.map(mapEnrollment),
  });
}

export function useEnrollmentQuery(enrollmentId: string | undefined) {
  return useQuery<EnrollmentSummary, NormalizedApiError>({
    queryKey: courseQueryKeys.detail(enrollmentId ?? ''),
    queryFn: async () => mapEnrollment((await fetchEnrollment(enrollmentId as string)).data),
    enabled: Boolean(enrollmentId),
  });
}

export function useCourseClassesQuery(enrollmentId: string | undefined) {
  return useQuery<ClassSession[], NormalizedApiError>({
    queryKey: courseQueryKeys.classes(enrollmentId ?? ''),
    queryFn: async () => (await fetchCourseClasses(enrollmentId as string)).data.map(mapClassSession),
    enabled: Boolean(enrollmentId),
  });
}

export function useCourseRecordingsQuery(enrollmentId: string | undefined) {
  return useQuery<Recording[], NormalizedApiError>({
    queryKey: courseQueryKeys.recordings(enrollmentId ?? ''),
    queryFn: async () => (await fetchCourseRecordings(enrollmentId as string)).data.map(mapRecording),
    enabled: Boolean(enrollmentId),
  });
}

export function useCourseResourcesQuery(enrollmentId: string | undefined) {
  return useQuery<ResourceFile[], NormalizedApiError>({
    queryKey: courseQueryKeys.resources(enrollmentId ?? ''),
    queryFn: async () => (await fetchCourseResources(enrollmentId as string)).data.map(mapResourceFile),
    enabled: Boolean(enrollmentId),
  });
}

export function useCourseSyllabusQuery(enrollmentId: string | undefined) {
  return useQuery<SyllabusModule[], NormalizedApiError>({
    queryKey: courseQueryKeys.syllabus(enrollmentId ?? ''),
    queryFn: async () => (await fetchCourseSyllabus(enrollmentId as string)).data.map(mapSyllabusModule),
    enabled: Boolean(enrollmentId),
  });
}

export function useCourseTestsQuery(enrollmentId: string | undefined) {
  return useQuery<TestSummary[], NormalizedApiError>({
    queryKey: courseQueryKeys.tests(enrollmentId ?? ''),
    queryFn: async () => (await fetchCourseTests(enrollmentId as string)).data.map(mapTest),
    enabled: Boolean(enrollmentId),
  });
}

export function useCourseAnnouncementsQuery(enrollmentId: string | undefined) {
  return useQuery<Announcement[], NormalizedApiError>({
    queryKey: courseQueryKeys.announcements(enrollmentId ?? ''),
    queryFn: async () => (await fetchCourseAnnouncements(enrollmentId as string)).data.map(mapAnnouncement),
    enabled: Boolean(enrollmentId),
  });
}

/**
 * Side-effecting (records provisional attendance) — call only from the
 * moment the student actually taps Join, never prefetch (CODING-STANDARDS.md).
 * Invalidates this course's classes list (status may flip to "live"/"completed")
 * and the dashboard (its `next_class` may now be stale).
 */
export function useJoinClassMutation(enrollmentId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation<ClassJoinDestination, NormalizedApiError, string>({
    mutationFn: async (sessionId: string) => mapClassJoinDestination((await joinClass(sessionId)).data),
    onSuccess: () => {
      if (enrollmentId) void queryClient.invalidateQueries({ queryKey: courseQueryKeys.classes(enrollmentId) });
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.summary });
    },
  });
}

/**
 * Side-effecting (records/updates watch progress, high-water-mark) — mint a
 * fresh signed URL only when the student actually taps a recording, never
 * prefetch. Rendering the anti-piracy watermark overlay is a documented
 * pre-existing gap (API-CONTRACT.md); the hand-off stays
 * `Linking.openURL()` at the call site. Invalidates this course's
 * recordings list and the dashboard (its `continue_recording` may now be
 * stale) since watch progress just changed server-side.
 */
export function usePlayRecordingMutation(enrollmentId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation<{ url: string }, NormalizedApiError, string>({
    mutationFn: async (recordingId: string) => ({ url: (await playRecording(recordingId)).data.url }),
    onSuccess: () => {
      if (enrollmentId) void queryClient.invalidateQueries({ queryKey: courseQueryKeys.recordings(enrollmentId) });
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.summary });
    },
  });
}

/** Always mints a fresh signed URL — never reuse a cached `download_url` (CODING-STANDARDS.md). */
export function useDownloadResourceMutation() {
  return useMutation<{ url: string; filename: string }, NormalizedApiError, string>({
    mutationFn: async (resourceId: string) => {
      const response = await downloadResource(resourceId);
      return { url: response.data.url, filename: response.data.filename };
    },
  });
}

export function useCompleteLessonMutation(enrollmentId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ lessonId: string; completed: boolean; syllabusPercent: number }, NormalizedApiError, { lessonId: string; completed: boolean }>({
    mutationFn: async ({ lessonId, completed }) => {
      const response = await completeLesson(enrollmentId, lessonId, completed);
      return {
        lessonId: response.data.lesson_id,
        completed: response.data.completed,
        syllabusPercent: response.data.syllabus_percent,
      };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: courseQueryKeys.syllabus(enrollmentId) });
      void queryClient.invalidateQueries({ queryKey: courseQueryKeys.detail(enrollmentId) });
    },
  });
}

export function useMarkAnnouncementReadMutation(enrollmentId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation<{ read: boolean }, NormalizedApiError, string>({
    mutationFn: async (announcementId: string) => (await markAnnouncementRead(announcementId)).data,
    onSuccess: () => {
      if (enrollmentId) void queryClient.invalidateQueries({ queryKey: courseQueryKeys.announcements(enrollmentId) });
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.summary });
    },
  });
}
