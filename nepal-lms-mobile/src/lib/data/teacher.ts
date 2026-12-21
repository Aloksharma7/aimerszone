/**
 * `/teacher/*` — verified directly against
 * `Api/V1/Teacher/{DashboardController,AnnouncementController,BatchController}.php`
 * on the backend (no API-CONTRACT.md entry exists yet for this portal).
 * One function per API area, called only from `src/hooks/*`
 * (CODING-STANDARDS.md) — see `src/lib/data/student.ts` for the pattern
 * this follows.
 */
import { apiFetch } from '@/lib/api/client';

import type {
  ApiTeacherAnnouncementCreatePayload,
  ApiTeacherAnnouncementCreateResponse,
  ApiTeacherAnnouncementListResponse,
  ApiTeacherAttendanceDetailResponse,
  ApiTeacherAttendanceFinalizeResponse,
  ApiTeacherAttendanceOverviewResponse,
  ApiTeacherAttendanceParticipantInput,
  ApiTeacherAttendanceReopenResponse,
  ApiTeacherAttendanceSaveResponse,
  ApiTeacherBatchDetailResponse,
  ApiTeacherBatchListResponse,
  ApiTeacherClassCancelResponse,
  ApiTeacherClassCreatePayload,
  ApiTeacherClassCreateResponse,
  ApiTeacherClassFallbackPayload,
  ApiTeacherClassFallbackResponse,
  ApiTeacherClassRecurringPayload,
  ApiTeacherClassRecurringResponse,
  ApiTeacherClassRescheduleResponse,
  ApiTeacherClassSessionDetailResponse,
  ApiTeacherClassSessionListResponse,
  ApiTeacherClassStartResponse,
  ApiTeacherDashboardResponse,
  ApiTeacherRecordingListResponse,
  ApiTeacherResourceFileListResponse,
  ApiTeacherTestSummaryListResponse,
} from './api-dtos';

export function fetchTeacherDashboard() {
  return apiFetch<ApiTeacherDashboardResponse>('/teacher/dashboard');
}

/**
 * `POST /teacher/classes/{sessionId}/start` — mints the Zoom host link (or
 * the published manual fallback) and flips the session to `live`. Teacher
 * equivalent of the student `join` destination; only call this when the
 * dashboard payload's `can_start && start_available` are both true.
 */
export function startTeacherClass(sessionId: string) {
  return apiFetch<ApiTeacherClassStartResponse>(`/teacher/classes/${sessionId}/start`, { method: 'POST' });
}

/** `GET /teacher/batches` — used by the new-announcement composer's batch picker; a teacher can only address batches they teach. */
export function fetchTeacherBatches(params: { page?: number } = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  // A teacher's own batch count is small — one page at the configured max
  // is enough for a chip picker, no need for infinite scroll here.
  query.set('per_page', '100');
  return apiFetch<ApiTeacherBatchListResponse>(`/teacher/batches?${query.toString()}`);
}

export function fetchTeacherAnnouncements(params: { page?: number } = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiTeacherAnnouncementListResponse>(`/teacher/announcements${suffix}`);
}

export type CreateTeacherAnnouncementPayload = {
  batchId: string;
  title: string;
  body: string;
  pinned?: boolean;
};

/** `POST /teacher/announcements` — 201 with just `{ id }`; the list is re-fetched (invalidated) to pick up the full row. */
export function createTeacherAnnouncement(payload: CreateTeacherAnnouncementPayload) {
  const body: ApiTeacherAnnouncementCreatePayload = {
    batch_id: payload.batchId,
    title: payload.title,
    body: payload.body,
    pinned: payload.pinned,
  };
  return apiFetch<ApiTeacherAnnouncementCreateResponse>('/teacher/announcements', {
    method: 'POST',
    body,
  });
}

/* -------------------------------------------------------------------- */
/* Batches                                                               */
/* -------------------------------------------------------------------- */

/** `GET /teacher/batches`, paginated — the Batches list screen (not the 100-per-page picker fetch above). */
export function fetchTeacherBatchList(params: { page?: number } = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiTeacherBatchListResponse>(`/teacher/batches${suffix}`);
}

/** `GET /teacher/batches/{batchId}` — `BatchController::show()`: batch info, roster, counts. */
export function fetchTeacherBatch(batchId: string) {
  return apiFetch<ApiTeacherBatchDetailResponse>(`/teacher/batches/${batchId}`);
}

/**
 * `GET /teacher/batches/{batchId}/recordings` — `Teacher\RecordingController::index()`.
 * Read-only for this app; authoring (pasting a YouTube id, resyncing) stays
 * a desktop-only task.
 */
export function fetchTeacherBatchRecordings(batchId: string) {
  return apiFetch<ApiTeacherRecordingListResponse>(`/teacher/batches/${batchId}/recordings`);
}

/** `GET /teacher/batches/{batchId}/resources` — `Teacher\ResourceController::index()`. Read-only for this app; uploading stays a desktop-only task. */
export function fetchTeacherBatchResources(batchId: string) {
  return apiFetch<ApiTeacherResourceFileListResponse>(`/teacher/batches/${batchId}/resources`);
}

/** `GET /teacher/batches/{batchId}/tests` — `Teacher\TestController::forBatch()`. Read-only for this app; building/grading a test stays a desktop-only task. */
export function fetchTeacherBatchTests(batchId: string) {
  return apiFetch<ApiTeacherTestSummaryListResponse>(`/teacher/batches/${batchId}/tests`);
}

/* -------------------------------------------------------------------- */
/* Classes                                                               */
/* -------------------------------------------------------------------- */

export type FetchTeacherClassesParams = {
  batchId?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
};

/** `GET /teacher/classes` — `ClassSessionController::index()`, filterable by `batch_id`/`status`/`from`/`to`. */
export function fetchTeacherClasses(params: FetchTeacherClassesParams = {}) {
  const query = new URLSearchParams();
  if (params.batchId) query.set('batch_id', params.batchId);
  if (params.status) query.set('status', params.status);
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiTeacherClassSessionListResponse>(`/teacher/classes${suffix}`);
}

/** `GET /teacher/classes/{sessionId}` — `ClassSessionController::show()`. */
export function fetchTeacherClass(sessionId: string) {
  return apiFetch<ApiTeacherClassSessionDetailResponse>(`/teacher/classes/${sessionId}`);
}

export type CreateTeacherClassPayload = {
  batchId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  instructions?: string;
};

/** `POST /teacher/classes` — a single class. */
export function createTeacherClass(payload: CreateTeacherClassPayload) {
  const body: ApiTeacherClassCreatePayload = {
    batch_id: payload.batchId,
    title: payload.title,
    starts_at: payload.startsAt,
    ends_at: payload.endsAt,
    instructions: payload.instructions,
  };
  return apiFetch<ApiTeacherClassCreateResponse>('/teacher/classes', { method: 'POST', body });
}

export type CreateTeacherRecurringClassesPayload = {
  batchId: string;
  title: string;
  instructions?: string;
  startDate: string;
  endDate: string;
  startTime: string;
  durationMinutes: number;
  frequency: 'daily' | 'weekly';
  days?: number[];
  numberTheTopics?: boolean;
};

/** `POST /teacher/classes/recurring` — bulk schedule, at most a 6-month range, at least one day required for `weekly`. */
export function createTeacherRecurringClasses(payload: CreateTeacherRecurringClassesPayload) {
  const body: ApiTeacherClassRecurringPayload = {
    batch_id: payload.batchId,
    title: payload.title,
    instructions: payload.instructions,
    start_date: payload.startDate,
    end_date: payload.endDate,
    start_time: payload.startTime,
    duration_minutes: payload.durationMinutes,
    frequency: payload.frequency,
    days: payload.days,
    number_the_topics: payload.numberTheTopics,
  };
  return apiFetch<ApiTeacherClassRecurringResponse>('/teacher/classes/recurring', { method: 'POST', body });
}

/** `POST /teacher/classes/{sessionId}/cancel` — blocked (`409 session_completed`) on an already-completed class. */
export function cancelTeacherClass(sessionId: string, reason: string) {
  return apiFetch<ApiTeacherClassCancelResponse>(`/teacher/classes/${sessionId}/cancel`, {
    method: 'POST',
    body: { reason },
  });
}

export type RescheduleTeacherClassPayload = { startsAt: string; endsAt: string; reason: string };

/** `PATCH /teacher/classes/{sessionId}` — reschedule; blocked (`409 session_completed`) on an already-completed class. */
export function rescheduleTeacherClass(sessionId: string, payload: RescheduleTeacherClassPayload) {
  return apiFetch<ApiTeacherClassRescheduleResponse>(`/teacher/classes/${sessionId}`, {
    method: 'PATCH',
    body: { starts_at: payload.startsAt, ends_at: payload.endsAt, reason: payload.reason },
  });
}

export type PublishTeacherClassFallbackPayload = { provider?: string; reference: string; reason: string };

/** `POST /teacher/classes/{sessionId}/fallback` — publishes a manual join link (a full `https://` URL) when the real provider is down. */
export function publishTeacherClassFallback(sessionId: string, payload: PublishTeacherClassFallbackPayload) {
  const body: ApiTeacherClassFallbackPayload = payload;
  return apiFetch<ApiTeacherClassFallbackResponse>(`/teacher/classes/${sessionId}/fallback`, {
    method: 'POST',
    body,
  });
}

/* -------------------------------------------------------------------- */
/* Attendance                                                            */
/* -------------------------------------------------------------------- */

/** `GET /teacher/attendance` — sessions awaiting (or already carrying) a register, plus the metrics strip. */
export function fetchTeacherAttendanceOverview() {
  return apiFetch<ApiTeacherAttendanceOverviewResponse>('/teacher/attendance');
}

/** `GET /teacher/classes/{sessionId}/attendance` — `AttendanceController::show()`. */
export function fetchTeacherAttendanceSession(sessionId: string) {
  return apiFetch<ApiTeacherAttendanceDetailResponse>(`/teacher/classes/${sessionId}/attendance`);
}

export type TeacherAttendanceParticipantInput = {
  studentId: string;
  attendanceStatus: string;
  overrideReason?: string | null;
};

function toApiParticipants(participants: TeacherAttendanceParticipantInput[]): ApiTeacherAttendanceParticipantInput[] {
  return participants.map((participant) => ({
    student_id: participant.studentId,
    attendance_status: participant.attendanceStatus as ApiTeacherAttendanceParticipantInput['attendance_status'],
    override_reason: participant.overrideReason ?? undefined,
  }));
}

/** `PUT /teacher/classes/{sessionId}/attendance` — saves a draft without closing the register. Blocked (`409 attendance_finalized`) once finalized. */
export function saveTeacherAttendance(sessionId: string, participants: TeacherAttendanceParticipantInput[]) {
  return apiFetch<ApiTeacherAttendanceSaveResponse>(`/teacher/classes/${sessionId}/attendance`, {
    method: 'PUT',
    body: { participants: toApiParticipants(participants) },
  });
}

/** `POST /teacher/classes/{sessionId}/attendance/finalize` — `422 attendance_undecided` when students are still on `review`. */
export function finalizeTeacherAttendance(sessionId: string, participants: TeacherAttendanceParticipantInput[]) {
  return apiFetch<ApiTeacherAttendanceFinalizeResponse>(`/teacher/classes/${sessionId}/attendance/finalize`, {
    method: 'POST',
    body: { participants: toApiParticipants(participants) },
  });
}

/** `POST /teacher/classes/{sessionId}/attendance/reopen` — an administrative override; requires a 10-500 char reason. */
export function reopenTeacherAttendance(sessionId: string, reason: string) {
  return apiFetch<ApiTeacherAttendanceReopenResponse>(`/teacher/classes/${sessionId}/attendance/reopen`, {
    method: 'POST',
    body: { reason },
  });
}
