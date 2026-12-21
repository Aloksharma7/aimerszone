/**
 * `/student/courses/*` + class-join + announcement-read calls — the
 * "Courses" API area (API-CONTRACT.md). One plain async function per
 * endpoint, wrapping `apiFetch`; hooks in `src/hooks/use-courses.ts` wrap
 * these in `useQuery`/`useMutation`.
 */
import { apiFetch } from '@/lib/api/client';

import type {
  ApiAnnouncementListResponse,
  ApiAnnouncementReadResponse,
  ApiClassJoinResponse,
  ApiClassSessionListResponse,
  ApiEnrollmentListResponse,
  ApiEnrollmentResponse,
  ApiLessonCompleteResponse,
  ApiRecordingListResponse,
  ApiRecordingPlaybackResponse,
  ApiResourceDownloadResponse,
  ApiResourceFileListResponse,
  ApiSyllabusModuleListResponse,
  ApiTestListResponse,
} from './api-dtos';

export function fetchEnrollments() {
  return apiFetch<ApiEnrollmentListResponse>('/student/courses');
}

export function fetchEnrollment(enrollmentId: string) {
  return apiFetch<ApiEnrollmentResponse>(`/student/courses/${enrollmentId}`);
}

export function fetchCourseClasses(enrollmentId: string) {
  return apiFetch<ApiClassSessionListResponse>(`/student/courses/${enrollmentId}/classes`);
}

export function fetchCourseRecordings(enrollmentId: string) {
  return apiFetch<ApiRecordingListResponse>(`/student/courses/${enrollmentId}/recordings`);
}

export function fetchCourseResources(enrollmentId: string) {
  return apiFetch<ApiResourceFileListResponse>(`/student/courses/${enrollmentId}/resources`);
}

export function fetchCourseSyllabus(enrollmentId: string) {
  return apiFetch<ApiSyllabusModuleListResponse>(`/student/courses/${enrollmentId}/syllabus`);
}

export function fetchCourseTests(enrollmentId: string) {
  return apiFetch<ApiTestListResponse>(`/student/courses/${enrollmentId}/tests`);
}

export function fetchCourseAnnouncements(enrollmentId: string) {
  return apiFetch<ApiAnnouncementListResponse>(`/student/courses/${enrollmentId}/announcements`);
}

/** Side-effecting — records provisional attendance. Only call at the moment the student actually taps Join, never prefetch. */
export function joinClass(sessionId: string) {
  return apiFetch<ApiClassJoinResponse>(`/student/classes/${sessionId}/join`, { method: 'POST' });
}

export function completeLesson(enrollmentId: string, lessonId: string, completed: boolean) {
  return apiFetch<ApiLessonCompleteResponse>(`/student/courses/${enrollmentId}/lessons/${lessonId}/complete`, {
    method: 'POST',
    body: { completed },
  });
}

/** Side-effecting (records/updates watch progress, high-water-mark) — call only when playback genuinely starts, never prefetch. */
export function playRecording(recordingId: string) {
  return apiFetch<ApiRecordingPlaybackResponse>(`/student/recordings/${recordingId}/playback`, { method: 'POST' });
}

/** Always mints a fresh signed URL — never reuse a cached `download_url`. */
export function downloadResource(resourceId: string) {
  return apiFetch<ApiResourceDownloadResponse>(`/student/resources/${resourceId}/download`, { method: 'POST' });
}

export function markAnnouncementRead(announcementId: string) {
  return apiFetch<ApiAnnouncementReadResponse>(`/student/announcements/${announcementId}/read`, { method: 'POST' });
}
