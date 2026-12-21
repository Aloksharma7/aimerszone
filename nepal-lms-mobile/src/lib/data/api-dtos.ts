/**
 * Wire-shape (snake_case) types, one per backend resource — mirrors
 * API-CONTRACT.md exactly. Never import an `Api*` type into a screen;
 * always go through `adapters.ts` first. Grows alongside screens — add the
 * next API area's DTOs here as it's wired, following this same pattern.
 */
import type { ApiDestinationResponse, ApiMessageResponse, ApiPaginatedResponse, ApiResponse } from '@/lib/api/contracts';

export type ApiRequiredAction = 'two_factor_challenge' | 'change_password' | 'verify_email' | null;

export type ApiAuthUser = {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  student_code: string | null;
  avatar_url: string | null;
  status: string;
};

/** The shared `AuthMeResource` shape — used by /auth/me, /auth/register, and (plus `token`) /auth/mobile-login. */
export type ApiAuthMeData = {
  user: ApiAuthUser;
  roles: string[];
  permissions: string[];
  required_action: ApiRequiredAction;
  portal_home: string;
};

export type ApiAuthMeResponse = ApiResponse<ApiAuthMeData>;

export type ApiLoginData = ApiAuthMeData & {
  token: string | null;
  /** Present only in the token:null / 2FA-required branch. */
  message?: string;
};

export type ApiLoginResponse = ApiResponse<ApiLoginData>;

/* -------------------------------------------------------------------- */
/* Courses — API-CONTRACT.md's "Courses" section                        */
/* -------------------------------------------------------------------- */

export type ApiEnrollmentStatus = 'active' | 'expired' | 'cancelled' | 'pending';

export type ApiCourseSummary = {
  id: string;
  slug: string;
  title: string;
  short_title: string | null;
  /** [relative URL] */
  thumbnail_url: string | null;
};

export type ApiBatchSummary = {
  id: string;
  title: string;
  status: string;
  schedule_summary: string | null;
  access_until: string | null;
  teacher_names: string[];
};

export type ApiEnrollmentProgress = {
  attendance_percent: number;
  recording_percent: number;
  test_percent: number;
  syllabus_percent: number;
  overall_percent: number;
};

/** `ApiEnrollment` — GET /student/courses, GET /student/courses/{enrollmentId}. */
export type ApiEnrollment = {
  id: string;
  status: ApiEnrollmentStatus;
  course: ApiCourseSummary;
  batch: ApiBatchSummary;
  access_end_at: string | null;
  progress: ApiEnrollmentProgress;
  /** Not always present on the single-enrollment detail endpoint. */
  next_action?: string | null;
};

export type ApiEnrollmentListResponse = ApiResponse<ApiEnrollment[]>;
export type ApiEnrollmentResponse = ApiResponse<ApiEnrollment>;

export type ApiClassSessionStatus = 'scheduled' | 'live' | 'completed' | 'rescheduled' | 'cancelled';

export type ApiClassSession = {
  id: string;
  enrollment_id: string | null;
  topic: string;
  course_title: string | null;
  batch_title: string | null;
  teacher_name: string | null;
  status: ApiClassSessionStatus;
  starts_at: string;
  ends_at: string;
  join_available: boolean;
  action_reason: string | null;
};

export type ApiClassSessionListResponse = ApiResponse<ApiClassSession[]>;

/** POST /student/classes/{sessionId}/join — the "destination" shape plus join-specific extras. */
export type ApiClassJoinResponse = ApiResponse<{
  url: string;
  expires_at: string;
  passcode: string | null;
  note: string | null;
}>;

export type ApiRecordingState = 'processing' | 'available';

export type ApiRecording = {
  id: string;
  enrollment_id: string | null;
  course_title: string | null;
  batch_title: string | null;
  title: string;
  module_title: string | null;
  recorded_at: string | null;
  released_at: string | null;
  teacher_name: string | null;
  duration_seconds: number | null;
  progress_percent: number;
  state: ApiRecordingState;
  /** [relative URL] */
  thumbnail_url: string | null;
  youtube_video_id: string | null;
};

export type ApiRecordingListResponse = ApiResponse<ApiRecording[]>;

/**
 * POST /student/recordings/{recording}/playback — side-effecting (records
 * watch progress, high-water-mark). `watermark` is the anti-piracy overlay
 * payload; rendering it in an embedded player is a documented, pre-existing
 * gap (API-CONTRACT.md) this rebuild doesn't newly introduce — the hand-off
 * stays `Linking.openURL()`, same as the old app, so the payload is only
 * typed as `unknown` here (nothing reads it yet).
 */
export type ApiRecordingPlaybackResponse = ApiResponse<{
  url: string;
  expires_at: string;
  resume_at_seconds: number;
  provider: string;
  watermark: unknown;
}>;

export type ApiResourceFile = {
  id: string;
  enrollment_id: string | null;
  course_title: string | null;
  title: string;
  module_title: string | null;
  file_type: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  released_at: string | null;
  /** [relative URL] — still needs resolveAssetUrl(), but per-tap download should re-hit the /download endpoint for a fresh signed URL. */
  download_url: string | null;
};

export type ApiResourceFileListResponse = ApiResponse<ApiResourceFile[]>;

/** POST /student/resources/{resource}/download — always a fresh signed URL, never reuse a cached one. */
export type ApiResourceDownloadResponse = ApiResponse<{
  url: string;
  expires_at: string;
  filename: string;
  size_bytes: number;
}>;

export type ApiSyllabusLessonState = 'Completed' | 'Available';

export type ApiSyllabusLesson = {
  id: string;
  title: string;
  type: string | null;
  state: ApiSyllabusLessonState;
  order: number;
};

export type ApiSyllabusModule = {
  id: string;
  title: string;
  order: number;
  progress_percent: number;
  lessons: ApiSyllabusLesson[];
};

export type ApiSyllabusModuleListResponse = ApiResponse<ApiSyllabusModule[]>;

/** POST /student/courses/{enrollmentId}/lessons/{lessonId}/complete */
export type ApiLessonCompleteResponse = ApiResponse<{
  lesson_id: string;
  completed: boolean;
  syllabus_percent: number;
}>;

export type ApiTestStatus = 'open' | 'scheduled' | 'closed' | 'result_released';

export type ApiTest = {
  id: string;
  enrollment_id: string | null;
  course_title: string | null;
  title: string;
  status: ApiTestStatus;
  opens_at: string | null;
  closes_at: string | null;
  duration_minutes: number;
  total_marks: number;
  score: number | null;
  attempts_used: number;
  attempts_allowed: number;
};

export type ApiTestListResponse = ApiResponse<ApiTest[]>;

/** Shared by GET /student/{notifications,announcements} and the per-course announcements endpoint. */
export type ApiAnnouncement = {
  id: string;
  title: string;
  summary: string | null;
  body: string | null;
  course_title: string | null;
  published_at: string | null;
  pinned: boolean;
  read: boolean;
  href: string | null;
};

export type ApiAnnouncementListResponse = ApiResponse<ApiAnnouncement[]>;

/** POST /student/announcements/{announcement}/read */
export type ApiAnnouncementReadResponse = ApiResponse<{ read: boolean }>;

/* -------------------------------------------------------------------- */
/* Dashboard — API-CONTRACT.md's "Dashboard" section                    */
/* -------------------------------------------------------------------- */

/**
 * GET /student/dashboard. Note on the wire-shape ambiguity in
 * API-CONTRACT.md: `upcoming_tests` is documented as "Test[] with
 * enrollment_id, attempts_used, best_score" while the Courses section's own
 * `ApiTest` names that field `score` — judged to be the same field
 * (documentation drift, not a second field), so this reuses `ApiTest`
 * as-is rather than inventing a parallel `best_score`-keyed type.
 */
export type ApiDashboard = {
  next_class: ApiClassSession | null;
  active_courses: ApiEnrollment[];
  upcoming_tests: ApiTest[];
  announcements: ApiAnnouncement[];
  continue_recording: ApiRecording | null;
  payment_review_count: number;
};

export type ApiDashboardResponse = ApiResponse<ApiDashboard>;

/* -------------------------------------------------------------------- */
/* Catalogue — API-CONTRACT.md's "Courses — catalogue and enrollment"   */
/* -------------------------------------------------------------------- */

export type ApiCatalogueBatch = {
  id: string;
  title: string;
  status: string;
  start_at: string | null;
  access_until: string | null;
  schedule_summary: string | null;
  price_npr: number;
  capacity: number | null;
  teacher_names: string[];
};

export type ApiCatalogueCourse = {
  id: string;
  slug: string;
  title: string;
  short_title: string | null;
  short_description: string | null;
  description: string | null;
  category: { id: string; name: string } | null;
  /** [relative URL] */
  thumbnail_url: string | null;
  access_type: 'free' | 'paid';
  starting_price_npr: number;
  original_price_npr: number | null;
  published: boolean;
  features: string[];
  modules_count: number | null;
  lessons_count: number | null;
  batches: ApiCatalogueBatch[];
  teacher: { id: string; name: string; slug: string } | null;
};

/** POST /student/enroll-free */
export type ApiEnrollFreeResponse = ApiResponse<{ enrollment_id: string; course_title: string }>;

/* -------------------------------------------------------------------- */
/* Payments — API-CONTRACT.md's "Payments (list) and Receipts" section  */
/* -------------------------------------------------------------------- */

export type ApiPaymentStatus = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'refunded' | 'cancelled';

/** `ApiPayment` — GET /student/payments (paginated). No documented server-side status filter, see API-CONTRACT.md — the Payments screen's segmented control filters client-side across loaded pages. */
export type ApiPayment = {
  id: string;
  status: ApiPaymentStatus;
  expected_amount_npr: number;
  submitted_amount_npr: number | null;
  payment_method: string | null;
  transaction_reference: string | null;
  submitted_at: string | null;
  rejection_reason: string | null;
  proof_preview_available: boolean;
  course_title: string | null;
  batch_title: string | null;
  receipt_id: string | null;
};

export type ApiPaymentListResponse = ApiPaginatedResponse<ApiPayment>;

/** POST /student/payments/{payment}/proof — standard destination shape, a signed view link to the student's own uploaded evidence. */
export type ApiPaymentProofResponse = ApiResponse<{ url: string; expires_at: string }>;

/**
 * `ApiReceipt` — GET /student/receipts (paginated), GET
 * /student/receipts/{receiptId} (single, scoped through the payment's
 * user_id — 404s, not 403, for another student's receipt id).
 */
export type ApiReceipt = {
  id: string;
  payment_id: string;
  issued_at: string;
  student_name: string;
  student_code: string | null;
  payment_reference: string | null;
  payment_method: string | null;
  course_title: string | null;
  batch_title: string | null;
  amount_npr: number;
};

export type ApiReceiptListResponse = ApiPaginatedResponse<ApiReceipt>;
export type ApiReceiptResponse = ApiResponse<ApiReceipt>;

/** POST /student/receipts/{receiptId}/download — standard destination shape plus `filename` (e.g. `receipt-<number>.pdf`). Fresh signed URL every call — never cache. */
export type ApiReceiptDownloadResponse = ApiResponse<{ url: string; expires_at: string; filename: string }>;

/* -------------------------------------------------------------------- */
/* Profile / Security — API-CONTRACT.md's "Profile / Security" section  */
/* -------------------------------------------------------------------- */

export type ApiAccountSession = {
  id: string;
  device: string | null;
  browser: string | null;
  platform: string | null;
  location: string | null;
  last_active_at: string;
  current: boolean;
};

/** `ApiAccountProfile` — GET /account/profile. Role-agnostic, shared across all 4 portals. */
export type ApiAccountProfile = {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  identity_code: string | null;
  /** [relative URL] */
  avatar_url: string | null;
  two_factor_enabled: boolean;
  two_factor_required: boolean;
  sessions: ApiAccountSession[];
};

export type ApiAccountProfileResponse = ApiResponse<ApiAccountProfile>;

/** POST /account/avatar — response only carries the new avatar_url, not the full profile. */
export type ApiAvatarUploadResponse = ApiResponse<{ avatar_url: string | null }>;

/** POST /account/sessions/revoke-others */
export type ApiRevokeSessionsResponse = ApiResponse<{ revoked: number }>;

/**
 * POST /account/two-factor/setup — same endpoint both steps, response shape
 * differs by which step ran. Step 1 (no `code`): `enabled: false` +
 * `secret`/`otpauth_url`. Step 2 (`code` in body): `enabled: true` +
 * `recovery_codes` (shown exactly once, never re-fetchable).
 */
export type ApiTwoFactorSetupStartResponse = ApiResponse<{
  enabled: false;
  secret: string;
  otpauth_url: string;
}>;

export type ApiTwoFactorSetupConfirmResponse = ApiResponse<{
  enabled: true;
  recovery_codes: string[];
}>;

/* -------------------------------------------------------------------- */
/* Support — API-CONTRACT.md's "Support" section                        */
/* -------------------------------------------------------------------- */

/** `courses` entry on `ApiSupportOverview` — `id` here is the enrollment id, used as the new-ticket form's "related course" field. */
export type ApiSupportCourse = {
  id: string;
  title: string;
};

export type ApiSupportContact = {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  hours: string | null;
};

export type ApiSupportFaq = {
  id: string;
  question: string;
  answer: string;
};

export type ApiSupportTicketStatus = 'open' | 'pending' | 'resolved' | 'closed';

export type ApiSupportTicket = {
  id: string;
  reference: string;
  subject: string;
  status: ApiSupportTicketStatus;
  created_at: string;
  resolved_at: string | null;
  reply_count: number;
  updated_at: string;
};

/** `GET /student/support` — combined overview, one call for the whole screen. */
export type ApiSupportOverview = {
  courses: ApiSupportCourse[];
  contact: ApiSupportContact;
  faqs: ApiSupportFaq[];
  tickets: ApiSupportTicket[];
};

export type ApiSupportOverviewResponse = ApiResponse<ApiSupportOverview>;

/** POST /student/support-tickets — 201 on success, 409 `support_tickets_disabled` when the institution turned tickets off. */
export type ApiSupportTicketCreateResponse = ApiResponse<{
  id: string;
  reference: string;
  status: ApiSupportTicketStatus;
}>;

/* -------------------------------------------------------------------- */
/* Teacher portal — verified directly against                           */
/* Api/V1/Teacher/{DashboardController,AnnouncementController,BatchController}.php */
/* and the shared ResolvesTeacherScope trait (no API-CONTRACT.md entry    */
/* exists for this portal yet)                                           */
/* -------------------------------------------------------------------- */

/** `ResolvesTeacherScope::sessionPayload()` — used by the dashboard's `next_session`/`today_sessions`. */
export type ApiTeacherClassSession = {
  id: string;
  title: string;
  course_title: string;
  batch_title: string;
  teacher_name: string | null;
  starts_at: string;
  ends_at: string;
  status: ApiClassSessionStatus;
  students_count: number;
  instructions: string | null;
  attendance_state: 'finalized' | 'pending';
  start_available: boolean;
  can_start: boolean;
  can_finalize_attendance: boolean;
  can_reopen_attendance: boolean;
};

/** `ResolvesTeacherScope::batchPayload()`. */
export type ApiTeacherBatch = {
  id: string;
  course_title: string;
  batch_title: string;
  students_count: number;
  schedule_summary: string;
  syllabus_progress_percent: number;
  next_class_at: string | null;
  next_class_label: string | null;
  status: string;
};

export type ApiTeacherBatchListResponse = ApiPaginatedResponse<ApiTeacherBatch>;

export type ApiTeacherFollowUpType = 'attendance' | 'recording' | 'test';

/** `ResolvesTeacherScope::followUps()`. */
export type ApiTeacherFollowUp = {
  id: string;
  title: string;
  detail: string;
  href: string;
  type: ApiTeacherFollowUpType;
};

export type ApiTeacherDashboardMetrics = {
  assigned_batches: number;
  ongoing_batches: number;
  upcoming_batches: number;
  classes_today: number;
  attendance_actions: number;
  active_students: number;
};

/** `GET /teacher/dashboard` — `Teacher\DashboardController::__invoke()`. */
export type ApiTeacherDashboard = {
  next_session: ApiTeacherClassSession | null;
  metrics: ApiTeacherDashboardMetrics;
  today_sessions: ApiTeacherClassSession[];
  follow_ups: ApiTeacherFollowUp[];
  batches: ApiTeacherBatch[];
};

export type ApiTeacherDashboardResponse = ApiResponse<ApiTeacherDashboard>;

/** `POST /teacher/classes/{sessionId}/start` — mints the host redirect link; teacher-side equivalent of the student join destination. */
export type ApiTeacherClassStartResponse = ApiResponse<{
  redirect_url: string;
  students_notified: boolean;
}>;

/**
 * `GET /teacher/announcements` (paginated) — `Teacher\AnnouncementController::index()`.
 * Reuses `ApiAnnouncement` since `AnnouncementResource` is the exact same
 * resource class the student notifications feed uses; note it has no
 * `batch_id`/`batch_title` field, only `course_title` (resolved from either
 * the announcement's own course or its batch's course on the backend).
 */
export type ApiTeacherAnnouncementListResponse = ApiPaginatedResponse<ApiAnnouncement>;

/** `POST /teacher/announcements` body — `Teacher\AnnouncementController::store()`. */
export type ApiTeacherAnnouncementCreatePayload = {
  batch_id: string;
  title: string;
  body: string;
  pinned?: boolean;
};

/** 201 response — the backend returns only the new id. */
export type ApiTeacherAnnouncementCreateResponse = ApiResponse<{ id: string }>;

/* -------------------------------------------------------------------- */
/* Teacher portal — Batches/Classes/Attendance, verified directly        */
/* against `Teacher\{BatchController,ClassSessionController,            */
/* AttendanceController}.php` and `ResolvesTeacherScope` (no             */
/* API-CONTRACT.md entry exists for these yet)                           */
/* -------------------------------------------------------------------- */

export type ApiTeacherBatchListResponseItem = ApiTeacherBatch;

/** `Teacher\BatchController::index()` row shape — reuses `batchPayload()`, so identical to `ApiTeacherBatch` above. Kept as a distinct alias so batches-list call sites don't couple to the dashboard's naming. */
export type ApiTeacherBatchListPaginated = ApiPaginatedResponse<ApiTeacherBatchListResponseItem>;

/** One student row on a batch's roster — `BatchController::show()`. */
export type ApiTeacherBatchStudent = {
  id: string;
  student_code: string | null;
  name: string;
  mobile: string | null;
  email: string | null;
  status: string;
  joined_at: string | null;
};

export type ApiTeacherBatchCounts = {
  classes: number;
  attendance_percent: number;
  recordings: number;
  tests: number;
  resources: number;
  announcements: number;
};

/** `GET /teacher/batches/{batchId}` — `BatchController::show()`. */
export type ApiTeacherBatchDetail = {
  batch: ApiTeacherBatch;
  students: ApiTeacherBatchStudent[];
  counts: ApiTeacherBatchCounts;
};

export type ApiTeacherBatchDetailResponse = ApiResponse<ApiTeacherBatchDetail>;

/**
 * `GET /teacher/batches/{batchId}/recordings` — `Teacher\RecordingController::index()`.
 * The base `RecordingResource` fields (same ones the student-facing
 * `ApiRecording` above carries) plus `is_public_warning`, a teacher-only
 * operational flag merged in by the controller (never sent to students) —
 * true when the underlying YouTube video is actually public rather than the
 * intended unlisted.
 */
export type ApiTeacherRecording = {
  id: string;
  enrollment_id: string | null;
  course_title: string | null;
  batch_title: string | null;
  title: string;
  module_title: string | null;
  recorded_at: string | null;
  released_at: string | null;
  teacher_name: string | null;
  duration_seconds: number | null;
  progress_percent: number;
  state: ApiRecordingState;
  sync_message: string | null;
  /** [relative URL] */
  thumbnail_url: string | null;
  orientation: string;
  youtube_video_id: string | null;
  syllabus_lesson_id: string | null;
  is_public_warning: boolean;
};

export type ApiTeacherRecordingListResponse = ApiResponse<ApiTeacherRecording[]>;

/**
 * `GET /teacher/batches/{batchId}/resources` — `Teacher\ResourceController::index()`.
 * The base `ResourceFileResource` fields plus teacher-only
 * release/visibility/download-count fields the student-facing
 * `ApiResourceFile` above doesn't carry.
 */
export type ApiTeacherResourceFile = {
  id: string;
  enrollment_id: string | null;
  course_title: string | null;
  title: string;
  module_title: string | null;
  file_type: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  released_at: string | null;
  download_url: string | null;
  syllabus_lesson_id: string | null;
  released: boolean;
  download_count: number;
  is_public: boolean;
};

export type ApiTeacherResourceFileListResponse = ApiResponse<ApiTeacherResourceFile[]>;

/**
 * `GET /teacher/batches/{batchId}/tests` — `Teacher\TestController::forBatch()`,
 * built from `summary()`. A leaner row than the student-facing `ApiTest`
 * above (no `total_marks`/`score`/`attempts_used`/`enrollment_id`/`course_title`),
 * plus `submissions_count` (submitted or graded attempts) which the student
 * shape never carries.
 */
export type ApiTeacherTestSummary = {
  id: string;
  title: string;
  opens_at: string | null;
  closes_at: string | null;
  duration_minutes: number;
  submissions_count: number;
  attempts_allowed: number;
  status: ApiTestStatus;
};

export type ApiTeacherTestSummaryListResponse = ApiResponse<ApiTeacherTestSummary[]>;

/** `ResolvesTeacherScope::sessionPayload()` — the shared shape for every class-session read across the teacher portal (dashboard, classes list/detail, attendance). */
export type ApiTeacherClassSessionListResponse = ApiPaginatedResponse<ApiTeacherClassSession>;

/** `ClassSessionController::show()` — `sessionPayload()` plus the Zoom sync/fallback fields only the detail screen needs. */
export type ApiTeacherClassSessionDetail = ApiTeacherClassSession & {
  zoom_meeting_id: string | null;
  zoom_sync_status: string | null;
  zoom_sync_message: string | null;
  zoom_synced_at: string | null;
  fallback_active: boolean;
  fallback_note: string | null;
};

export type ApiTeacherClassSessionDetailResponse = ApiResponse<ApiTeacherClassSessionDetail>;

/** `POST /teacher/classes` body — `ClassSessionController::store()`. */
export type ApiTeacherClassCreatePayload = {
  batch_id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  instructions?: string;
};

export type ApiTeacherClassCreateResponse = ApiResponse<{ id: string }>;

export type ApiTeacherClassFrequency = 'daily' | 'weekly';

/** `POST /teacher/classes/recurring` body — `ClassSessionController::storeRecurring()`. */
export type ApiTeacherClassRecurringPayload = {
  batch_id: string;
  title: string;
  instructions?: string;
  start_date: string;
  end_date: string;
  start_time: string;
  duration_minutes: number;
  frequency: ApiTeacherClassFrequency;
  days?: number[];
  number_the_topics?: boolean;
};

export type ApiTeacherClassRecurringResponse = ApiResponse<{
  created: number;
  skipped_past: number;
  first_at: string;
  last_at: string;
  meetings_pending: boolean;
}>;

/** `POST /teacher/classes/{sessionId}/cancel` body — `ClassSessionController::cancel()`. */
export type ApiTeacherClassCancelPayload = { reason: string };

export type ApiTeacherClassCancelResponse = ApiResponse<{ status: string }>;

/** `PATCH /teacher/classes/{sessionId}` body — `ClassSessionController::update()` (reschedule). */
export type ApiTeacherClassReschedulePayload = {
  starts_at: string;
  ends_at: string;
  reason: string;
};

/** Returns the full refreshed `sessionPayload()`. */
export type ApiTeacherClassRescheduleResponse = ApiResponse<ApiTeacherClassSession>;

/** `POST /teacher/classes/{sessionId}/fallback` body — `ClassSessionController::fallback()`. */
export type ApiTeacherClassFallbackPayload = {
  provider?: string;
  reference: string;
  reason: string;
};

export type ApiTeacherClassFallbackResponse = ApiResponse<{ fallback_active: boolean }>;

/** The five `AttendanceStatus` enum values — `App\Enums\AttendanceStatus::values()`. */
export type ApiAttendanceStatus = 'present' | 'absent' | 'late' | 'excused' | 'review';

/** One row of `AttendanceController::index()`'s `sessions` array. */
export type ApiTeacherAttendanceSessionRow = {
  id: string;
  title: string;
  batch_title: string;
  starts_at: string;
  students_count: number;
  status: 'finalized' | 'pending';
};

export type ApiTeacherAttendanceMetrics = {
  awaiting: number;
  finalized_this_week: number;
  assigned_students: number;
};

/** `GET /teacher/attendance` — `AttendanceController::index()`. Not paginated (a `limit()`-capped plain array), unlike the other teacher list endpoints. */
export type ApiTeacherAttendanceOverview = {
  sessions: ApiTeacherAttendanceSessionRow[];
  metrics: ApiTeacherAttendanceMetrics;
};

export type ApiTeacherAttendanceOverviewResponse = ApiResponse<ApiTeacherAttendanceOverview>;

export type ApiTeacherAttendanceMatchConfidence = 'none' | 'low' | 'high';

/** One row of `AttendanceController::show()`'s `participants` array. */
export type ApiTeacherAttendanceParticipant = {
  student_id: string;
  student_name: string;
  participant_name: string | null;
  duration_seconds: number | null;
  match_confidence: ApiTeacherAttendanceMatchConfidence;
  attendance_status: ApiAttendanceStatus;
  override_reason: string | null;
};

export type ApiTeacherAttendanceSummary = {
  enrolled: number;
  matched: number;
  unmatched: number;
  needs_review: number;
  finalized: boolean;
};

/** `GET /teacher/classes/{sessionId}/attendance` — `AttendanceController::show()`. */
export type ApiTeacherAttendanceDetail = {
  session: ApiTeacherClassSession;
  summary: ApiTeacherAttendanceSummary;
  participants: ApiTeacherAttendanceParticipant[];
};

export type ApiTeacherAttendanceDetailResponse = ApiResponse<ApiTeacherAttendanceDetail>;

/** Body shared by `save()`/`finalize()` — `AttendanceController::validatedParticipants()`. */
export type ApiTeacherAttendanceParticipantInput = {
  student_id: string;
  attendance_status: ApiAttendanceStatus;
  override_reason?: string | null;
};

export type ApiTeacherAttendanceSavePayload = { participants: ApiTeacherAttendanceParticipantInput[] };

export type ApiTeacherAttendanceSaveResponse = ApiResponse<{ saved: number }>;

export type ApiTeacherAttendanceFinalizeResponse = ApiResponse<{ finalized: boolean }>;

/** `POST /teacher/classes/{sessionId}/attendance/reopen` body — `AttendanceController::reopen()`. */
export type ApiTeacherAttendanceReopenPayload = { reason: string };

export type ApiTeacherAttendanceReopenResponse = ApiResponse<{ reopened: boolean }>;

/* -------------------------------------------------------------------- */
/* Staff portal — Students                                              */
/* -------------------------------------------------------------------- */

export type ApiStaffStudentStatus = 'active' | 'suspended' | 'pending';

/** `Staff\StudentController::payload()` — `index()`/`show()` row shape. */
export type ApiStaffStudent = {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  student_code: string | null;
  status: ApiStaffStudentStatus;
  current_course_title: string | null;
  joined_at: string | null;
};

export type ApiStaffStudentListResponse = ApiPaginatedResponse<ApiStaffStudent>;
export type ApiStaffStudentDetailResponse = ApiResponse<ApiStaffStudent>;

/** `POST /staff/students` body — `StudentController::store()`'s validated fields. */
export type ApiStaffStudentCreatePayload = {
  name: string;
  mobile: string;
  email?: string | null;
  preferred_language?: 'en' | 'ne';
  password_setup_method: 'link' | 'temporary';
  inquiry?: string;
  internal_note?: string;
};

/**
 * `array_filter()`'d on the backend — `temporary_password` (and, in theory,
 * `student_code`) is simply absent from the JSON when falsy, not `null`.
 * Every field but `id` is therefore optional here, not nullable.
 */
export type ApiStaffStudentCreateResponse = ApiResponse<{
  id: string;
  student_code?: string;
  temporary_password?: string;
}>;

export type ApiStaffSupportActionType = 'password-reset' | 'contact-correction' | 'revoke-sessions';

/** `POST /staff/students/{student}/support-actions` body — `StudentController::supportAction()`. */
export type ApiStaffSupportActionPayload = {
  action: ApiStaffSupportActionType;
  reason: string;
};

export type ApiStaffSupportActionResponse = ApiResponse<{ id: string; outcome: string }>;

/* -------------------------------------------------------------------- */
/* Staff portal — Enrollments                                           */
/* -------------------------------------------------------------------- */

/** `App\Enums\EnrollmentStatus::values()` — a superset of `ApiEnrollmentStatus` above (adds `paused`). */
export type ApiStaffEnrollmentStatus = 'pending' | 'active' | 'paused' | 'expired' | 'cancelled';

/** `Staff\EnrollmentController::payload()` — `index()` row shape. */
export type ApiStaffEnrollment = {
  id: string;
  student_name: string;
  course_title: string;
  batch_title: string;
  access_end_at: string;
  status: ApiStaffEnrollmentStatus;
};

export type ApiStaffEnrollmentListResponse = ApiPaginatedResponse<ApiStaffEnrollment>;

/** `Staff\EnrollmentController::detailPayload()` — `show()`. */
export type ApiStaffEnrollmentDetail = {
  id: string;
  student_id: string | null;
  student_name: string;
  student_code: string | null;
  student_mobile: string | null;
  student_email: string | null;
  course_id: string | null;
  course_title: string;
  batch_id: string | null;
  batch_title: string;
  status: ApiStaffEnrollmentStatus;
  source: string | null;
  access_start_at: string | null;
  access_end_at: string | null;
  activated_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  has_payment: boolean;
  attendance_percent: number | null;
  recording_percent: number | null;
  test_percent: number | null;
  overall_percent: number | null;
  created_at: string | null;
};

export type ApiStaffEnrollmentDetailResponse = ApiResponse<ApiStaffEnrollmentDetail>;

/** `POST /staff/enrollments/{enrollment}/cancel` body — 409 `already_cancelled` if already cancelled. */
export type ApiStaffEnrollmentCancelPayload = { reason: string };

export type ApiStaffEnrollmentCancelResponse = ApiMessageResponse;

/* -------------------------------------------------------------------- */
/* Staff portal — Payment submissions (the enroll flow)                 */
/* -------------------------------------------------------------------- */

/** `PaymentSubmissionController::riskLabel()`'s already-labeled strings — never re-derived client-side. */
export type ApiStaffPaymentRiskLabel = 'Normal' | 'Duplicate evidence' | 'Short payment' | 'Full waiver' | 'Overpayment' | 'Flagged';

/** `Staff\PaymentSubmissionController::payload()` — `index()`/`show()` row shape. Reuses `ApiPaymentStatus`-equivalent string values (`App\Enums\PaymentStatus`), matching `ApiPayment.status` above. */
export type ApiStaffPaymentSubmission = {
  id: string;
  student_name: string | null;
  status: 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'refunded' | 'cancelled';
  expected_amount_npr: number;
  submitted_amount_npr: number;
  payment_method: string;
  transaction_reference: string | null;
  submitted_at: string | null;
  rejection_reason: string | null;
  proof_preview_available: boolean;
  course_title: string | null;
  batch_title: string | null;
  risk_label: ApiStaffPaymentRiskLabel;
};

export type ApiStaffPaymentSubmissionListResponse = ApiPaginatedResponse<ApiStaffPaymentSubmission>;
export type ApiStaffPaymentSubmissionDetailResponse = ApiResponse<ApiStaffPaymentSubmission>;

/**
 * `POST /staff/payment-submissions` — multipart form (`proof` is a file,
 * required only when `status: 'submitted'`). Sent as `FormData`, never
 * JSON-stringified — see `lib/data/staff.ts`'s `createStaffPaymentSubmission()`.
 */
export type ApiStaffPaymentSubmissionCreateFields = {
  student_id: string;
  course_id: string;
  batch_id?: string;
  payment_method: string;
  amount_npr: number;
  payer_name: string;
  transaction_reference?: string;
  payment_date: string;
  internal_note?: string;
  status: 'draft' | 'submitted';
};

export type ApiStaffPaymentSubmissionCreateResponse = ApiResponse<{ id: string; status: string }>;

/** `POST /staff/payment-submissions/{payment}/proof` — a fresh signed view link, never cached. */
export type ApiStaffPaymentProofResponse = ApiDestinationResponse;

/** `POST /staff/payment-submissions/{payment}/notify` body. */
export type ApiStaffPaymentNotifyPayload = { note?: string };

export type ApiStaffPaymentNotifyResponse = ApiResponse<{ notified: boolean }>;

/* -------------------------------------------------------------------- */
/* Accounting portal — Payment review queue                             */
/*                                                                       */
/* `Api/V1/Accounting/PaymentController.php` + `routes/api.php`'s        */
/* `accounting` prefix group — `payments.view`-gated for index/show/proof,*/
/* `payments.review`-gated separately for decide(). A different route    */
/* prefix and permission split from the staff payment-submissions above, */
/* per that section's own "out of scope" note in `lib/data/staff.ts`.    */
/* -------------------------------------------------------------------- */

/** `SharesPaymentPayload::queuePayload()` — `index()` row shape. */
export type ApiAccountingPaymentQueueItem = {
  id: string;
  student_name: string;
  status: ApiPaymentStatus;
  expected_amount_npr: number;
  submitted_amount_npr: number;
  payment_method: string;
  transaction_reference: string | null;
  submitted_at: string | null;
  rejection_reason: string | null;
  proof_preview_available: boolean;
  course_title: string | null;
  batch_title: string | null;
  risk_label: ApiStaffPaymentRiskLabel;
};

export type ApiAccountingPaymentQueueListResponse = ApiPaginatedResponse<ApiAccountingPaymentQueueItem>;

export type ApiAccountingDuplicateCheckState = 'duplicate' | 'warning' | 'clear';

export type ApiAccountingDuplicateCheck = {
  state: ApiAccountingDuplicateCheckState;
  message: string;
};

/** `Accounting\PaymentController::show()` — full decision detail. */
export type ApiAccountingPaymentDetail = {
  id: string;
  status: ApiPaymentStatus;
  submitted_at: string;
  submitted_by_name: string | null;
  student: {
    id: string;
    student_code: string | null;
    name: string;
    mobile: string | null;
  };
  course_title: string;
  batch_title: string;
  expected_amount_npr: number;
  submitted_amount_npr: number;
  payment_method: string;
  transaction_reference: string | null;
  paid_at: string | null;
  existing_enrollment_label: string;
  proof: {
    original_name: string | null;
    mime_type: string | null;
    size_label: string | null;
    available: boolean;
  };
  duplicate_check: ApiAccountingDuplicateCheck;
};

export type ApiAccountingPaymentDetailResponse = ApiResponse<ApiAccountingPaymentDetail>;

/** `POST /accounting/payments/{payment}/proof` — a fresh signed view link, never cached. */
export type ApiAccountingPaymentProofResponse = ApiDestinationResponse;

/** `POST /accounting/payments/{payment}/decision` body — `reason` required unless `decision: 'approve'`. */
export type ApiAccountingPaymentDecisionPayload = {
  decision: 'approve' | 'reject' | 'flag';
  reason?: string;
};

/** Carries the backend's own human-readable `message` — shown verbatim, never re-derived client-side. */
export type ApiAccountingPaymentDecisionResponse = ApiResponse<{
  status: ApiPaymentStatus;
  message: string;
}>;

/* -------------------------------------------------------------------- */
/* Accounting portal — Adjustments & Refunds                            */
/*                                                                       */
/* `Api/V1/Accounting/LedgerController.php` — money corrections against */
/* an already-`approved` payment. Nothing here edits the original       */
/* payment record; each correction is its own new ledger row. Both      */
/* `adjustments()` and `refunds()` return `{ items, metrics }` in a      */
/* single-resource envelope (not `ApiPaginatedResponse` — the backend   */
/* caps each list at `perPage(100)` with no page param), so these lists */
/* fetch once rather than paginating like the payment queue does.       */
/* -------------------------------------------------------------------- */

export type ApiAccountingAdjustmentType = 'discount' | 'waiver' | 'penalty' | 'correction';

/** `LedgerController::adjustments()` row shape. `amount_npr` is signed — negative for discount/waiver (a credit), positive for penalty/correction (a debit). */
export type ApiAccountingAdjustmentItem = {
  id: string;
  payment_id: string;
  student_name: string;
  type: ApiAccountingAdjustmentType;
  amount_npr: number;
  reason: string;
  created_at: string;
  status: 'recorded';
};

/**
 * A confirmed backend quirk (see `LedgerController::adjustments()`): these
 * three fields are actually computed from `Refund`, not `LedgerAdjustment`,
 * even on this endpoint. Surfaced as-is per that method's own metrics —
 * never "corrected" client-side, since that would just be a different guess
 * at what the backend meant to return.
 */
export type ApiAccountingAdjustmentMetrics = {
  pending: number;
  completed_month: number;
  refunded_month_npr: number;
};

export type ApiAccountingAdjustmentListResponse = ApiResponse<{
  items: ApiAccountingAdjustmentItem[];
  metrics: ApiAccountingAdjustmentMetrics;
}>;

/** `POST /accounting/adjustments` body — `type` accepts backend synonyms server-side, but only the four canonical values above should ever be sent. */
export type ApiAccountingAdjustmentPayload = {
  payment_id: string;
  type: ApiAccountingAdjustmentType;
  amount_npr: number;
  reason: string;
  authorization_reference: string;
};

export type ApiAccountingAdjustmentCreateResponse = ApiResponse<{ id: string }>;

export type ApiAccountingRefundStatus = 'requested' | 'processed';

/** `LedgerController::refunds()` row shape. */
export type ApiAccountingRefundItem = {
  id: string;
  payment_id: string;
  student_name: string;
  amount_npr: number;
  reason: string;
  requested_at: string;
  status: ApiAccountingRefundStatus;
};

/** `exceptions` — refunds requested 7+ days ago and still not processed (`refunds()`'s own definition). */
export type ApiAccountingRefundMetrics = {
  pending: number;
  completed_month: number;
  completed_amount_npr: number;
  exceptions: number;
};

export type ApiAccountingRefundListResponse = ApiResponse<{
  items: ApiAccountingRefundItem[];
  metrics: ApiAccountingRefundMetrics;
}>;

/** `POST /accounting/refunds` body. */
export type ApiAccountingRefundPayload = {
  payment_id: string;
  amount_npr: number;
  reason: string;
  method?: string;
  reference?: string;
};

export type ApiAccountingRefundCreateResponse = ApiResponse<{ id: string; status: ApiAccountingRefundStatus }>;

/** `POST /accounting/refunds/{refund}/complete` body — every field optional. */
export type ApiAccountingRefundCompletePayload = {
  reference?: string;
  method?: string;
  note?: string;
};

export type ApiAccountingRefundCompleteResponse = ApiResponse<{ status: ApiAccountingRefundStatus }>;

/* -------------------------------------------------------------------- */
/* Accounting portal — Receipts                                         */
/*                                                                       */
/* `LedgerController::receipts()` — `receipts.view`-gated, institution-  */
/* wide read-only list, capped server-side at 100 (no page param), same  */
/* single-shot `{ items, metrics }` envelope as adjustments/refunds.     */
/* -------------------------------------------------------------------- */

/** `LedgerController::receipts()` row shape. */
export type ApiAccountingReceiptItem = {
  id: string;
  payment_id: string;
  student_name: string;
  course_title: string;
  amount_npr: number;
  issued_at: string;
  status: 'issued';
};

export type ApiAccountingReceiptMetrics = {
  today: number;
  month: number;
  adjusted: number;
};

export type ApiAccountingReceiptListResponse = ApiResponse<{
  items: ApiAccountingReceiptItem[];
  metrics: ApiAccountingReceiptMetrics;
}>;

/* -------------------------------------------------------------------- */
/* Staff portal — Support inbox                                         */
/*                                                                       */
/* `Api/V1/Support/TicketController.php` + `routes/api.php`'s `support`  */
/* prefix group. `Api*` DTOs mirror the wire shape 1:1 (snake_case); see  */
/* `types/lms.ts`'s `SupportInbox*` section for why these are named      */
/* `ApiSupportInbox*` rather than `ApiSupport*` (that prefix already     */
/* belongs to the student portal's own ticket-creation feature above).   */
/* -------------------------------------------------------------------- */

export type ApiSupportInboxTicketStatus = 'open' | 'pending' | 'resolved' | 'closed';
export type ApiSupportInboxTicketPriority = 'low' | 'normal' | 'high';

/** `TicketController::summary()`. */
export type ApiSupportInboxTicketSummary = {
  id: string;
  reference: string;
  subject: string;
  category: string | null;
  status: ApiSupportInboxTicketStatus;
  priority: ApiSupportInboxTicketPriority;
  student_name: string;
  course_title: string | null;
  assignee_name: string | null;
  message_count: number;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

/** `TicketController::index()` metrics — `waiting_over_2_days` is the backend's own "neglected" definition, shown verbatim. */
export type ApiSupportInboxMetrics = {
  open: number;
  pending: number;
  resolved_month: number;
  waiting_over_2_days: number;
};

/**
 * `GET /support/tickets` — `support.view`-gated. Deliberately NOT
 * `ApiPaginatedResponse` (the backend caps this list at `perPage(100)` with
 * no page param, same non-paginated shape family as adjustments/refunds),
 * and its sort order (open→pending→resolved→closed, oldest first within
 * each) is intentional server-side — never re-sort these items client-side.
 */
export type ApiSupportInboxTicketListResponse = ApiResponse<{
  items: ApiSupportInboxTicketSummary[];
  metrics: ApiSupportInboxMetrics;
}>;

/** `TicketController::detail()`'s `messages[]` row. */
export type ApiSupportInboxMessage = {
  id: string;
  body: string;
  is_internal: boolean;
  author_name: string;
  from_student: boolean;
  created_at: string;
};

/**
 * `TicketController::detail()` — `show()`/`reply()`/`update()` all return
 * this same shape. `messages` is already filtered server-side to exclude
 * internal notes for a viewer where `can_manage` is false.
 */
export type ApiSupportInboxTicketDetail = ApiSupportInboxTicketSummary & {
  message: string;
  email: string | null;
  mobile: string | null;
  resolution_note: string | null;
  can_manage: boolean;
  messages: ApiSupportInboxMessage[];
};

export type ApiSupportInboxTicketDetailResponse = ApiResponse<ApiSupportInboxTicketDetail>;

/**
 * `POST /support/tickets/{ticket}/messages` body. `is_internal`/`status`
 * are only meaningful (and only take effect) for a manager — the backend
 * silently ignores/derives them otherwise (`reply()`'s own status-transition
 * rule: a staff reply auto-advances to "pending" unless a status is passed
 * explicitly), so the client should never force a status just to mimic that.
 */
export type ApiSupportInboxReplyPayload = {
  body: string;
  is_internal?: boolean;
  status?: ApiSupportInboxTicketStatus;
};

/** `PATCH /support/tickets/{ticket}` body — every field optional, `support.manage`-gated. */
export type ApiSupportInboxUpdatePayload = {
  status?: ApiSupportInboxTicketStatus;
  priority?: ApiSupportInboxTicketPriority;
  assigned_to?: string | null;
  resolution_note?: string | null;
};

/** `GET /support/assignees` — `support.manage`-gated. */
export type ApiSupportInboxAssignee = {
  id: string;
  name: string;
};

export type ApiSupportInboxAssigneesResponse = ApiResponse<ApiSupportInboxAssignee[]>;

/* -------------------------------------------------------------------- */
/* Staff portal — Courses/batches (enroll flow pickers)                 */
/* -------------------------------------------------------------------- */

/** `BatchResource`, as returned through `Staff\CourseController` — includes `price_npr`, unlike the student-facing `ApiBatchSummary` above. */
export type ApiStaffPickerBatch = {
  id: string;
  title: string;
  status: string;
  start_at: string | null;
  end_at: string | null;
  access_until: string | null;
  schedule_summary: string | null;
  price_npr: number;
  capacity: number | null;
  teacher_names?: string[];
};

/** `CourseSummaryResource` plus `Staff\CourseController::index()`'s officer-facing extras. */
export type ApiStaffCourseListItem = {
  id: string;
  slug: string;
  code: string | null;
  title: string;
  short_title: string | null;
  short_description: string | null;
  category: { id: string; name: string } | null;
  /** [relative URL] */
  thumbnail_url: string | null;
  access_type: 'free' | 'paid';
  starting_price_npr: number;
  original_price_npr: number | null;
  published: boolean;
  available_batches?: number;
  features: string[];
  modules_count: number | null;
  lessons_count: number | null;
  batches?: ApiStaffPickerBatch[];
  enrollments_count: number;
  batches_count: number;
  owner_name: string;
  updated_at: string | null;
};

export type ApiStaffCourseListResponse = ApiPaginatedResponse<ApiStaffCourseListItem>;

/** `Staff\CourseController::show()` — `CourseDetailResource`, always with `batches` loaded (the enroll flow's batch picker source). */
export type ApiStaffCourseDetail = ApiStaffCourseListItem & {
  description: string | null;
};

export type ApiStaffCourseDetailResponse = ApiResponse<ApiStaffCourseDetail>;

/** `GET /public/payment-methods` (`PublicSite\PaymentMethodController`) — reused by the enroll flow's payment-method picker; no staff-specific equivalent exists. */
export type ApiStaffPaymentMethod = {
  id: string;
  name: string;
  account_name: string | null;
  account_identifier: string | null;
  qr_image_url: string | null;
  instructions: string | null;
};

export type ApiStaffPaymentMethodListResponse = ApiResponse<ApiStaffPaymentMethod[]>;

/* -------------------------------------------------------------------- */
/* Admin portal — Dashboard, Users, Categories, Courses, Batches,       */
/* Teacher directory (picker only)                                      */
/*                                                                       */
/* Verified directly against                                            */
/* `Api/V1/Admin/{DashboardController,UserController,CategoryController, */
/* CourseController,BatchController,TeacherController}.php` on the       */
/* backend — no API-CONTRACT.md/DESIGN-SYSTEM.md entry exists for this   */
/* portal yet. Classes is separate: Admin reuses the Teacher portal's    */
/* own screens/DTOs wholesale (see `(admin)/classes/*` and the           */
/* `EnsureRole`/`AccessGuard::taughtBatchIds()` admin bypasses those rely */
/* on) rather than getting its own Admin-prefixed Classes types here.    */
/* Announcements and FAQs get their own `ApiAdminAnnouncement*`/         */
/* `ApiAdminFaq*` types further down this file. Audit Log/Integrations/  */
/* Roles/Platform Settings/Reports remain separate future work. Syllabus */
/* authoring (modules/lessons) is also out of scope for the Courses      */
/* screens below — they only touch the top-level course fields           */
/* `CourseController::validated()` accepts.                              */
/* -------------------------------------------------------------------- */

/** `Admin\DashboardController::metrics()`. */
export type ApiAdminDashboardMetrics = {
  active_students: number;
  active_batches: number;
  published_courses: number;
  categories: number;
  active_enrollments: number;
  pending_payments: number;
  collections_month_npr: number;
  approved_payments: number;
};

/** `Admin\DashboardController::services()` — one row per moving part (web app, API, Zoom, YouTube integrations). */
export type ApiAdminServiceHealth = {
  name: string;
  health_percent: number;
  status: string;
};

/** `Admin\DashboardController::audit()` — last 10 entries, newest first. */
export type ApiAdminAuditEntry = {
  id: string;
  actor_label: string;
  action: string;
  target_label: string;
  occurred_at: string;
  reason: string | null;
};

/** `Admin\DashboardController::readiness()` — four go-live-checklist percentages (0-100). */
export type ApiAdminReadiness = {
  brand: number;
  launch_data: number;
  policies: number;
  technical: number;
};

/** `AdminAttentionService::items()` — merged in uncached (see `DashboardController::__invoke()`); the same feed the old web app's notification bell used. */
export type ApiAdminAttentionItem = {
  id: string;
  title: string;
  detail: string;
  href: string;
  tone: 'amber' | 'blue' | 'red' | 'violet';
};

export type ApiAdminDashboard = {
  metrics: ApiAdminDashboardMetrics;
  services: ApiAdminServiceHealth[];
  audit: ApiAdminAuditEntry[];
  readiness: ApiAdminReadiness;
  attention: ApiAdminAttentionItem[];
};

export type ApiAdminDashboardResponse = ApiResponse<ApiAdminDashboard>;

/** `App\Enums\RoleKey::values()`. */
export type ApiAdminRole = 'student' | 'teacher' | 'staff' | 'admin' | 'super_admin';

/** `App\Enums\UserStatus::values()`. */
export type ApiAdminUserStatus = 'active' | 'suspended' | 'pending';

/** `Admin\UserController::summary()` — `index()` row shape, and the base of `show()`'s `user` object. */
export type ApiAdminUserSummary = {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  primary_role: ApiAdminRole;
  status: ApiAdminUserStatus;
  last_seen_at: string | null;
  mfa_enabled: boolean;
};

export type ApiAdminUserListResponse = ApiPaginatedResponse<ApiAdminUserSummary>;

export type ApiAdminUserEnrollment = {
  id: string;
  course_title: string;
  batch_title: string;
  access_label: string;
  basis_label: string;
  status: string;
};

export type ApiAdminUserActivityEntry = {
  id: string;
  occurred_at: string;
  action: string;
  detail: string;
};

/** `Admin\UserController::show()`. */
export type ApiAdminUserDetail = {
  user: ApiAdminUserSummary & { student_code: string | null; email_verified: boolean };
  metrics: {
    active_enrollments: number;
    approved_payments: number;
    learning_progress_percent: number;
    last_sign_in_label: string;
  };
  enrollments: ApiAdminUserEnrollment[];
  activity: ApiAdminUserActivityEntry[];
};

export type ApiAdminUserDetailResponse = ApiResponse<ApiAdminUserDetail>;

/** `POST /admin/users` body — `UserController::store()`'s validated fields. */
export type ApiAdminUserCreatePayload = {
  name: string;
  email: string;
  mobile?: string;
  primary_role: ApiAdminRole;
  staff_code?: string;
  language?: 'en' | 'ne';
  password_setup_method: 'link' | 'temporary';
};

/**
 * `array_filter()`'d on the backend — `staff_code`/`temporary_password` are
 * simply absent from the JSON when falsy, not `null`. Every field but `id`
 * is therefore optional here, not nullable.
 */
export type ApiAdminUserCreateResponse = ApiResponse<{
  id: string;
  staff_code?: string;
  /** Shown once, so the administrator can hand it over in person. Not recoverable afterwards. */
  temporary_password?: string;
}>;

/** `PATCH /admin/users/{user}` body — `UserController::update()`. */
export type ApiAdminUserUpdatePayload = {
  name?: string;
  email?: string | null;
  mobile?: string | null;
  primary_role?: ApiAdminRole;
  language?: string;
};

export type ApiAdminUserUpdateResponse = ApiResponse<{ id: string }>;

/** `POST /admin/users/{user}/actions/{action}` — one endpoint for five lifecycle actions. */
export type ApiAdminUserActionType = 'password-reset' | 'revoke-sessions' | 'mfa-reset' | 'suspend' | 'reactivate';

/**
 * `reason` is required by the backend for `suspend`/`reactivate`/`mfa-reset`
 * (`422 reason_required` otherwise) and optional for
 * `password-reset`/`revoke-sessions`.
 */
export type ApiAdminUserActionPayload = { reason?: string };

export type ApiAdminUserActionResponse = ApiResponse<{ status: string }>;

/** `DELETE /admin/users/{user}` body — `reason` is accepted but not required by the backend. */
export type ApiAdminUserArchivePayload = { reason?: string };

/** Archive — soft, reversible-by-support-only; never a real delete. */
export type ApiAdminUserArchiveResponse = ApiMessageResponse;

/** `Admin\CategoryController::index()` row — includes inactive categories, unlike the public catalogue endpoint. */
export type ApiAdminCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  course_count: number;
};

export type ApiAdminCategoryListResponse = ApiResponse<ApiAdminCategory[]>;

/** `POST`/`PATCH /admin/categories` body — `CategoryController::validated()`. */
export type ApiAdminCategoryUpsertPayload = {
  name?: string;
  slug?: string;
  description?: string | null;
  sort_order?: number;
  is_active?: boolean;
};

export type ApiAdminCategoryCreateResponse = ApiResponse<{ id: string; name: string; slug: string }>;
export type ApiAdminCategoryUpdateResponse = ApiResponse<{ id: string; slug: string }>;

/** `409 category_in_use` if the category still has courses. */
export type ApiAdminCategoryDeleteResponse = ApiMessageResponse;

/** `CourseController::validated()`'s fixed feature set — chip-select, not free text. */
export type ApiAdminCourseFeature = 'Live' | 'Recordings' | 'Tests' | 'Notes';

/**
 * `Admin\CourseController::index()`/`show()` row, via `CourseSummaryResource`
 * — the exact same resource `ApiCatalogueCourse` above is built from (the
 * public catalogue), plus the admin-only `code` field. Kept as its own type
 * rather than extending `ApiCatalogueCourse` because this list also carries
 * drafts and archived courses the public shape is never asked to represent.
 *
 * `starting_price_npr` is the cheapest *open/ongoing batch* price, falling
 * back to the course's own `price_npr` only when no such batch exists
 * (`Course::startingPrice()`) — neither `index()`/`show()` ever returns the
 * raw `price_npr` column directly. For a course with no batches yet (the
 * common case for anything created from this screen, since batch
 * management is separate/out of scope here) the two are identical; the
 * course form's edit path only re-sends `price_npr` when the administrator
 * actually touches the price field, so this derived value is never blindly
 * written back over a real per-batch price.
 */
export type ApiAdminCourse = {
  id: string;
  slug: string;
  code: string | null;
  title: string;
  short_title: string | null;
  short_description: string | null;
  description: string | null;
  category: { id: string; name: string } | null;
  /** [relative URL] */
  thumbnail_url: string | null;
  access_type: 'free' | 'paid';
  starting_price_npr: number;
  original_price_npr: number | null;
  published: boolean;
  features: ApiAdminCourseFeature[];
  available_batches: number;
};

export type ApiAdminCourseListResponse = ApiPaginatedResponse<ApiAdminCourse>;
export type ApiAdminCourseDetailResponse = ApiResponse<ApiAdminCourse>;

/**
 * `POST`/`PATCH /admin/courses` body — `CourseController::validated()`.
 * `title`/`slug`/`access_type` are required on create (`sometimes` on
 * update, like every other field here). `thumbnail_url` is a plain URL
 * string, a separate alternative to the multipart `uploadThumbnail()`
 * endpoint below — both write the same `thumbnail_path` column.
 */
export type ApiAdminCourseUpsertPayload = {
  title?: string;
  slug?: string;
  code?: string | null;
  category_id?: string | null;
  short_title?: string | null;
  short_description?: string | null;
  description?: string | null;
  access_type?: 'free' | 'paid';
  price_npr?: number;
  original_price_npr?: number | null;
  thumbnail_url?: string | null;
  features?: ApiAdminCourseFeature[];
  published?: boolean;
};

export type ApiAdminCourseCreateResponse = ApiResponse<{ id: string; slug: string }>;
export type ApiAdminCourseUpdateResponse = ApiResponse<{ id: string; slug: string }>;

/** `POST /admin/courses/{course}/thumbnail` — multipart; needs an existing course id, so only reachable once a course has already been created. */
export type ApiAdminCourseThumbnailResponse = ApiResponse<{ thumbnail_url: string | null }>;

/** `DELETE /admin/courses/{course}/thumbnail`. */
export type ApiAdminCourseThumbnailDeleteResponse = ApiMessageResponse;

/** `DELETE /admin/courses/{course}` — archive (soft, reversible via `restore()`). `409 course_in_use` (active enrollments) / `course_has_open_batches`, both surfaced verbatim. */
export type ApiAdminCourseArchiveResponse = ApiMessageResponse;

/** `POST /admin/courses/{course}/restore`. */
export type ApiAdminCourseRestoreResponse = ApiMessageResponse;

/** `App\Enums\BatchStatus::values()`. */
export type ApiAdminBatchStatus = 'draft' | 'open' | 'ongoing' | 'completed' | 'closed' | 'cancelled';

/**
 * `Admin\BatchController::payload()` — the shape both `index()` and
 * `show()` return. `code` is deliberately never included here (unlike
 * `ApiAdminCourse`'s `code`) — `admin-batch-form.tsx` only shows a Code
 * field on create, never prefilled on edit, because of that gap.
 *
 * `start_date`/`end_date`/`access_until_date` are the plain `YYYY-MM-DD`
 * values the edit form's date fields use directly (no time component to
 * combine); `start_at`/`end_at` are the same start/end as ISO datetimes,
 * kept only for list/detail display.
 */
export type ApiAdminBatch = {
  id: string;
  title: string;
  course_title: string;
  teacher_name: string | null;
  teacher_names: string[];
  schedule_summary: string | null;
  students_count: number;
  capacity: number;
  start_at: string | null;
  end_at: string | null;
  status: ApiAdminBatchStatus;
  course_id: string;
  teacher_ids: string[];
  start_date: string | null;
  end_date: string | null;
  access_until_date: string | null;
  price_npr: number;
};

export type ApiAdminBatchListResponse = ApiPaginatedResponse<ApiAdminBatch>;
export type ApiAdminBatchDetailResponse = ApiResponse<ApiAdminBatch>;

/**
 * `POST`/`PATCH /admin/batches` body — `BatchController::validated()`.
 * `schedule_days`/`class_start_time`/`class_end_time` are real fields the
 * backend also validates but are deliberately never sent here — confirmed
 * against this project's own history that the real, working web app only
 * ever drives scheduling through the free-text `schedule_summary`, never
 * those three, so matching that actual behavior is correct, not a
 * shortcut. `teacher_ids` should always carry at least one id — the
 * backend floors it at `min:1` (a teacherless batch can't hold classes or
 * attendance).
 */
export type ApiAdminBatchUpsertPayload = {
  course_id?: string;
  title?: string;
  code?: string | null;
  status?: ApiAdminBatchStatus;
  start_at?: string | null;
  end_at?: string | null;
  access_until?: string | null;
  schedule_summary?: string | null;
  price_npr?: number;
  capacity?: number | null;
  teacher_ids?: string[];
};

export type ApiAdminBatchCreateResponse = ApiResponse<{ id: string }>;
export type ApiAdminBatchUpdateResponse = ApiResponse<{ id: string }>;

/** `DELETE /admin/batches/{batch}` — archive (soft, reversible via `restore()`). `409 batch_in_use` (active students) / `batch_has_pending_payments`, both surfaced verbatim. */
export type ApiAdminBatchArchiveResponse = ApiMessageResponse;

/** `POST /admin/batches/{batch}/restore`. */
export type ApiAdminBatchRestoreResponse = ApiMessageResponse;

// `forceDestroy()` (`DELETE /admin/batches/{batch}/permanent`) is
// deliberately not wired up here, for the same reason as
// `CourseController::forceDestroy()` (see `admin-course-form.tsx`'s header
// comment): only reachable once a batch has zero enrolments and zero
// payments ever, which makes it rare and irreversible enough not to
// deserve screen space in a mobile admin app. Archive (wired up below)
// covers the real day-to-day need.

/**
 * `Admin\TeacherController::index()` row — the faculty directory,
 * including teachers without a public profile (the public `/teachers`
 * endpoint hides those, which is exactly why this admin-only endpoint is
 * used for the batch form's teacher picker instead — an unpublished or
 * still-being-onboarded teacher account must still be assignable to a
 * batch). Only used as that picker's data source here, not a full
 * directory screen.
 *
 * `id` is the `teacher_profile` id when a profile exists, and just the
 * user id when it doesn't — `user_id` is the one field guaranteed, in
 * both branches, to be the real `users.id` a batch's `teacher_ids`
 * validates against. Always read `user_id`, never `id`.
 */
export type ApiAdminTeacher = {
  id: string;
  user_id: string;
  name: string;
};

/* -------------------------------------------------------------------- */
/* Admin portal — Announcements                                         */
/*                                                                       */
/* Verified directly against `Api/V1/Admin/AnnouncementController.php`. */
/* Distinct, `ApiAdminAnnouncement`-prefixed types — `ApiAnnouncement`   */
/* above is the Teacher/Student announcements feed's own shape (body +   */
/* read state), not this admin history-list row (pre-labeled audience/   */
/* channel/schedule strings, no body).                                  */
/* -------------------------------------------------------------------- */

/** `App\Enums\AnnouncementAudience::values()`. */
export type ApiAdminAnnouncementAudience = 'all' | 'course' | 'batch' | 'role';

export type ApiAdminAnnouncementChannel = 'portal' | 'email' | 'sms' | 'whatsapp';

/** `App\Enums\AnnouncementStatus::values()`. */
export type ApiAdminAnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'archived';

/** `Admin\AnnouncementController::index()` row. */
export type ApiAdminAnnouncement = {
  id: string;
  title: string;
  audience_label: string;
  author_name: string;
  channel_label: string;
  scheduled_label: string;
  status: ApiAdminAnnouncementStatus;
};

export type ApiAdminAnnouncementMetrics = {
  published_month: number;
  scheduled: number;
  next_scheduled_label: string;
  delivery_rate_percent: number;
};

/** `GET /admin/announcements` — flat, unpaginated (capped at 100). */
export type ApiAdminAnnouncementListResponse = ApiResponse<{
  items: ApiAdminAnnouncement[];
  metrics: ApiAdminAnnouncementMetrics;
}>;

/**
 * `POST /admin/announcements` body — `AnnouncementController::store()`.
 * `status` is the field a real, previously-shipped bug silently dropped
 * (unvalidated server-side, so the composer's "Save draft" button had no
 * effect and every save published or scheduled immediately) — now
 * validated, so the composer's Save-draft vs Publish actions must send it
 * correctly. `course_id`/`batch_id`/`role_key` are conditionally required
 * by `audience`, enforced server-side via `required_if`.
 */
export type ApiAdminAnnouncementCreatePayload = {
  title: string;
  summary?: string;
  body: string;
  audience: ApiAdminAnnouncementAudience;
  course_id?: string;
  batch_id?: string;
  role_key?: string;
  channel?: ApiAdminAnnouncementChannel;
  status?: 'draft' | 'published';
  publish_at?: string;
  pinned?: boolean;
  link?: string;
};

export type ApiAdminAnnouncementCreateResponse = ApiResponse<{ id: string; status: ApiAdminAnnouncementStatus }>;

/** `PATCH /admin/announcements/{announcement}` body — every field `sometimes`; audience/channel/schedule are not editable after creation. */
export type ApiAdminAnnouncementUpdatePayload = {
  title?: string;
  summary?: string | null;
  body?: string;
  pinned?: boolean;
  status?: ApiAdminAnnouncementStatus;
};

export type ApiAdminAnnouncementUpdateResponse = ApiResponse<{ id: string }>;

/** `DELETE /admin/announcements/{announcement}` — hard delete; nothing but the announcement's own read receipts reference it, so no in-use guard/409 exists here (unlike Courses/Batches). */
export type ApiAdminAnnouncementDeleteResponse = ApiMessageResponse;

/* -------------------------------------------------------------------- */
/* Admin portal — FAQs                                                  */
/*                                                                       */
/* Verified directly against `Api/V1/Admin/FaqController.php`. Distinct  */
/* from `ApiSupportFaq` above (the public, published-only shape) — this  */
/* also carries unpublished entries and the fields needed to edit one.   */
/* -------------------------------------------------------------------- */

/** `Admin\FaqController::index()` row — flat array, not paginated. */
export type ApiAdminFaq = {
  id: string;
  question: string;
  answer: string;
  category: string;
  sort_order: number;
  is_published: boolean;
};

export type ApiAdminFaqListResponse = ApiResponse<ApiAdminFaq[]>;

/** `POST`/`PATCH /admin/faqs` body — `FaqController::validated()`. `category` defaults server-side to `"general"` when omitted on create. */
export type ApiAdminFaqUpsertPayload = {
  question?: string;
  answer?: string;
  category?: string;
  sort_order?: number;
  is_published?: boolean;
};

export type ApiAdminFaqCreateResponse = ApiResponse<{ id: string }>;
export type ApiAdminFaqUpdateResponse = ApiResponse<{ id: string }>;

/** `DELETE /admin/faqs/{faq}` — plain hard delete, no in-use guard at all (unlike Categories' `category_in_use` 409). */
export type ApiAdminFaqDeleteResponse = ApiMessageResponse;

export type ApiAdminTeacherListResponse = ApiPaginatedResponse<ApiAdminTeacher>;

/* -------------------------------------------------------------------- */
/* Admin portal — Audit Log                                             */
/*                                                                       */
/* Verified directly against `Api/V1/Admin/AuditLogController.php`.     */
/* Read-only; no create/update/delete DTOs exist for this domain.        */
/* -------------------------------------------------------------------- */

/**
 * `AuditLogController::ACTION_GROUPS`' exact four keys — read directly off
 * the backend constant, never re-invented client-side (its own doc comment
 * warns a prior UI shipped these groups without the backend ever reading
 * them).
 */
export type ApiAdminAuditActionGroup = 'identity_access' | 'payments' | 'learning_operations' | 'settings';

/** `Admin\AuditLogController::index()` row. */
export type ApiAdminAuditLogEntry = {
  id: string;
  actor_label: string;
  action: string;
  target_label: string;
  occurred_at: string;
  reason: string | null;
};

export type ApiAdminAuditLogListResponse = ApiPaginatedResponse<ApiAdminAuditLogEntry>;

/* -------------------------------------------------------------------- */
/* Admin portal — Reports                                               */
/*                                                                       */
/* Verified directly against `Api/V1/Admin/ReportController.php`. Unlike */
/* every other admin endpoint, these three build their rows by hand      */
/* rather than through a Resource class, so the wire keys are already    */
/* camelCase — these DTOs double as the screen's own data type, with no  */
/* adapters.ts round-trip (see that file's matching comment).            */
/* -------------------------------------------------------------------- */

/**
 * `Admin\ReportController::academic()` row — one per batch, no pagination.
 * `attendance`/`testAverage`/`syllabus`/`recordings` are literal percent
 * strings (e.g. "82%") built server-side, not numbers — never reformatted.
 */
export type ApiAdminAcademicReportRow = {
  id: string;
  batch: string;
  students: number;
  attendance: string;
  testAverage: string;
  syllabus: string;
  recordings: string;
  followUp: number;
};

export type ApiAdminAcademicReportResponse = ApiResponse<ApiAdminAcademicReportRow[]>;

/** `Admin\ReportController::enrollments()` row — one per month, oldest-to-newest, defaults to the last 6 months. */
export type ApiAdminEnrollmentReportRow = {
  id: string;
  period: string;
  new: number;
  approved: number;
  pending: number;
  rejected: number;
  free: number;
  transfers: number;
};

export type ApiAdminEnrollmentReportResponse = ApiResponse<ApiAdminEnrollmentReportRow[]>;

/**
 * `Admin\ReportController::finance()` row — one per day, defaults to the
 * last 30 days. Already most-recent-first server-side (the controller's own
 * trailing `->reverse()`) — do not re-reverse client-side.
 */
export type ApiAdminFinanceReportRow = {
  id: string;
  date: string;
  transactions: number;
  gross: number;
  refunds: number;
  adjustments: number;
  net: number;
  pending: number;
};

export type ApiAdminFinanceReportResponse = ApiResponse<ApiAdminFinanceReportRow[]>;
