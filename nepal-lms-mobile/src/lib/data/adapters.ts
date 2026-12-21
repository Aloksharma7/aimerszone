/**
 * `Api* -> domain type` mapping functions — snake_case to camelCase,
 * status-enum relabeling, `resolveAssetUrl()` calls for any field
 * API-CONTRACT.md flags `[relative URL]`. Pure functions, no I/O — this is
 * what CODING-STANDARDS.md's testing section means by "cheap, high-value"
 * unit-test targets.
 */
import { resolveAssetUrl } from '@/lib/api/assets';
import type {
  AccountProfile,
  AccountSession,
  AdminAnnouncement,
  AdminAnnouncementList,
  AdminAttentionItem,
  AdminAuditEntry,
  AdminAuditLogEntry,
  AdminBatch,
  AdminCategory,
  AdminCourse,
  AdminDashboard,
  AdminFaq,
  AdminReadiness,
  AdminServiceHealth,
  AdminTeacher,
  AdminUserActionResult,
  AdminUserCreateResult,
  AdminUserDetail,
  AdminUserSummary,
  Announcement,
  AuthSessionInfo,
  AuthUser,
  BatchSummary,
  CatalogueBatch,
  CatalogueCourse,
  ClassJoinDestination,
  ClassSession,
  CourseSummary,
  Dashboard,
  EnrollmentProgress,
  EnrollmentSummary,
  Payment,
  Receipt,
  Recording,
  ResourceFile,
  SupportContact,
  SupportCourse,
  SupportFaq,
  SupportOverview,
  SupportTicket,
  SyllabusLesson,
  SyllabusModule,
  TeacherAttendanceDetail,
  TeacherAttendanceOverview,
  TeacherAttendanceParticipant,
  TeacherBatchDetail,
  TeacherBatchStudent,
  TeacherRecording,
  TeacherResourceFile,
  TeacherTestSummary,
  AccountingAdjustmentItem,
  AccountingAdjustmentList,
  AccountingAdjustmentMetrics,
  AccountingPaymentDetail,
  AccountingPaymentQueueItem,
  AccountingRefundItem,
  AccountingRefundList,
  AccountingRefundMetrics,
  AccountingReceiptItem,
  AccountingReceiptList,
  AccountingReceiptMetrics,
  SupportInboxAssignee,
  SupportInboxMessage,
  SupportInboxMetrics,
  SupportInboxTicketDetail,
  SupportInboxTicketList,
  SupportInboxTicketSummary,
  StaffCourseDetail,
  StaffCourseListItem,
  StaffEnrollmentDetail,
  StaffEnrollmentSummary,
  StaffPaymentMethod,
  StaffPaymentSubmission,
  StaffPickerBatch,
  StaffStudent,
  StaffStudentCreateResult,
  StaffSupportActionResult,
  TeacherBatchSummary,
  TeacherClassSession,
  TeacherClassSessionDetail,
  TeacherDashboard,
  TeacherFollowUp,
  TestSummary,
} from '@/types/lms';

import type {
  ApiAccountProfile,
  ApiAccountSession,
  ApiAdminAnnouncement,
  ApiAdminAnnouncementListResponse,
  ApiAdminBatch,
  ApiAdminCategory,
  ApiAdminCourse,
  ApiAdminDashboard,
  ApiAdminAuditLogEntry,
  ApiAdminFaq,
  ApiAdminTeacher,
  ApiAdminUserActionResponse,
  ApiAdminUserCreateResponse,
  ApiAdminUserDetail,
  ApiAdminUserSummary,
  ApiAnnouncement,
  ApiAuthMeData,
  ApiAuthUser,
  ApiBatchSummary,
  ApiCatalogueBatch,
  ApiCatalogueCourse,
  ApiClassJoinResponse,
  ApiClassSession,
  ApiCourseSummary,
  ApiDashboard,
  ApiEnrollment,
  ApiEnrollmentProgress,
  ApiPayment,
  ApiReceipt,
  ApiRecording,
  ApiResourceFile,
  ApiSupportContact,
  ApiSupportCourse,
  ApiSupportFaq,
  ApiSupportOverview,
  ApiSupportTicket,
  ApiSyllabusLesson,
  ApiSyllabusModule,
  ApiTeacherAttendanceDetail,
  ApiTeacherAttendanceOverview,
  ApiTeacherAttendanceParticipant,
  ApiTeacherBatch,
  ApiTeacherBatchDetail,
  ApiTeacherBatchStudent,
  ApiTeacherRecording,
  ApiTeacherResourceFile,
  ApiTeacherTestSummary,
  ApiTeacherClassSession,
  ApiTeacherClassSessionDetail,
  ApiTeacherDashboard,
  ApiTeacherFollowUp,
  ApiAccountingAdjustmentItem,
  ApiAccountingAdjustmentListResponse,
  ApiAccountingPaymentDetail,
  ApiAccountingPaymentQueueItem,
  ApiAccountingRefundItem,
  ApiAccountingRefundListResponse,
  ApiAccountingReceiptItem,
  ApiAccountingReceiptListResponse,
  ApiSupportInboxAssignee,
  ApiSupportInboxMessage,
  ApiSupportInboxTicketDetail,
  ApiSupportInboxTicketListResponse,
  ApiSupportInboxTicketSummary,
  ApiStaffCourseDetail,
  ApiStaffCourseListItem,
  ApiStaffEnrollment,
  ApiStaffEnrollmentDetail,
  ApiStaffPaymentMethod,
  ApiStaffPaymentSubmission,
  ApiStaffPickerBatch,
  ApiStaffStudent,
  ApiStaffStudentCreateResponse,
  ApiStaffSupportActionResponse,
  ApiTest,
} from './api-dtos';

export function mapAuthUser(user: ApiAuthUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    studentCode: user.student_code,
    avatarUrl: resolveAssetUrl(user.avatar_url),
    status: user.status,
  };
}

export function mapAuthSessionInfo(data: ApiAuthMeData): AuthSessionInfo {
  return {
    user: mapAuthUser(data.user),
    roles: data.roles,
    permissions: data.permissions,
    requiredAction: data.required_action,
    portalHome: data.portal_home,
  };
}

/* -------------------------------------------------------------------- */
/* Courses                                                               */
/* -------------------------------------------------------------------- */

export function mapCourseSummary(course: ApiCourseSummary): CourseSummary {
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    shortTitle: course.short_title,
    thumbnailUrl: resolveAssetUrl(course.thumbnail_url),
  };
}

export function mapBatchSummary(batch: ApiBatchSummary): BatchSummary {
  return {
    id: batch.id,
    title: batch.title,
    status: batch.status,
    scheduleSummary: batch.schedule_summary,
    accessUntil: batch.access_until,
    teacherNames: batch.teacher_names,
  };
}

export function mapEnrollmentProgress(progress: ApiEnrollmentProgress): EnrollmentProgress {
  return {
    attendancePercent: progress.attendance_percent,
    recordingPercent: progress.recording_percent,
    testPercent: progress.test_percent,
    syllabusPercent: progress.syllabus_percent,
    overallPercent: progress.overall_percent,
  };
}

export function mapEnrollment(api: ApiEnrollment): EnrollmentSummary {
  return {
    id: api.id,
    status: api.status,
    course: mapCourseSummary(api.course),
    batch: mapBatchSummary(api.batch),
    accessEndAt: api.access_end_at,
    progress: mapEnrollmentProgress(api.progress),
    nextAction: api.next_action ?? null,
  };
}

export function mapClassSession(api: ApiClassSession): ClassSession {
  return {
    id: api.id,
    enrollmentId: api.enrollment_id,
    topic: api.topic,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    teacherName: api.teacher_name,
    status: api.status,
    startsAt: api.starts_at,
    endsAt: api.ends_at,
    joinAvailable: api.join_available,
    actionReason: api.action_reason,
  };
}

export function mapClassJoinDestination(response: ApiClassJoinResponse['data']): ClassJoinDestination {
  return {
    url: response.url,
    expiresAt: response.expires_at,
    passcode: response.passcode,
    note: response.note,
  };
}

export function mapRecording(api: ApiRecording): Recording {
  return {
    id: api.id,
    enrollmentId: api.enrollment_id,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    title: api.title,
    moduleTitle: api.module_title,
    recordedAt: api.recorded_at,
    releasedAt: api.released_at,
    teacherName: api.teacher_name,
    durationSeconds: api.duration_seconds,
    progressPercent: api.progress_percent,
    state: api.state,
    thumbnailUrl: resolveAssetUrl(api.thumbnail_url),
    youtubeVideoId: api.youtube_video_id,
  };
}

export function mapResourceFile(api: ApiResourceFile): ResourceFile {
  return {
    id: api.id,
    enrollmentId: api.enrollment_id,
    courseTitle: api.course_title,
    title: api.title,
    moduleTitle: api.module_title,
    fileType: api.file_type,
    mimeType: api.mime_type,
    sizeBytes: api.size_bytes,
    releasedAt: api.released_at,
    downloadUrl: resolveAssetUrl(api.download_url),
  };
}

export function mapSyllabusLesson(api: ApiSyllabusLesson): SyllabusLesson {
  return {
    id: api.id,
    title: api.title,
    type: api.type,
    state: api.state,
    order: api.order,
  };
}

export function mapSyllabusModule(api: ApiSyllabusModule): SyllabusModule {
  return {
    id: api.id,
    title: api.title,
    order: api.order,
    progressPercent: api.progress_percent,
    lessons: api.lessons.map(mapSyllabusLesson),
  };
}

export function mapTest(api: ApiTest): TestSummary {
  return {
    id: api.id,
    enrollmentId: api.enrollment_id,
    courseTitle: api.course_title,
    title: api.title,
    status: api.status,
    opensAt: api.opens_at,
    closesAt: api.closes_at,
    durationMinutes: api.duration_minutes,
    totalMarks: api.total_marks,
    score: api.score,
    attemptsUsed: api.attempts_used,
    attemptsAllowed: api.attempts_allowed,
  };
}

export function mapAnnouncement(api: ApiAnnouncement): Announcement {
  return {
    id: api.id,
    title: api.title,
    summary: api.summary,
    body: api.body,
    courseTitle: api.course_title,
    publishedAt: api.published_at,
    pinned: api.pinned,
    read: api.read,
    href: api.href,
  };
}

/* -------------------------------------------------------------------- */
/* Dashboard                                                             */
/* -------------------------------------------------------------------- */

export function mapDashboard(data: ApiDashboard): Dashboard {
  return {
    nextClass: data.next_class ? mapClassSession(data.next_class) : null,
    activeCourses: data.active_courses.map(mapEnrollment),
    upcomingTests: data.upcoming_tests.map(mapTest),
    announcements: data.announcements.map(mapAnnouncement),
    continueRecording: data.continue_recording ? mapRecording(data.continue_recording) : null,
    paymentReviewCount: data.payment_review_count,
  };
}

/* -------------------------------------------------------------------- */
/* Catalogue                                                             */
/* -------------------------------------------------------------------- */

export function mapCatalogueBatch(api: ApiCatalogueBatch): CatalogueBatch {
  return {
    id: api.id,
    title: api.title,
    status: api.status,
    startAt: api.start_at,
    accessUntil: api.access_until,
    scheduleSummary: api.schedule_summary,
    priceNpr: api.price_npr,
    capacity: api.capacity,
    teacherNames: api.teacher_names,
  };
}

export function mapCatalogueCourse(api: ApiCatalogueCourse): CatalogueCourse {
  return {
    id: api.id,
    slug: api.slug,
    title: api.title,
    shortTitle: api.short_title,
    shortDescription: api.short_description,
    description: api.description,
    category: api.category,
    thumbnailUrl: resolveAssetUrl(api.thumbnail_url),
    accessType: api.access_type,
    startingPriceNpr: api.starting_price_npr,
    originalPriceNpr: api.original_price_npr,
    published: api.published,
    features: api.features,
    modulesCount: api.modules_count,
    lessonsCount: api.lessons_count,
    batches: api.batches.map(mapCatalogueBatch),
    teacher: api.teacher,
  };
}

/* -------------------------------------------------------------------- */
/* Payments                                                              */
/* -------------------------------------------------------------------- */

export function mapPayment(api: ApiPayment): Payment {
  return {
    id: api.id,
    status: api.status,
    expectedAmountNpr: api.expected_amount_npr,
    submittedAmountNpr: api.submitted_amount_npr,
    paymentMethod: api.payment_method,
    transactionReference: api.transaction_reference,
    submittedAt: api.submitted_at,
    rejectionReason: api.rejection_reason,
    proofPreviewAvailable: api.proof_preview_available,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    receiptId: api.receipt_id,
  };
}

/* -------------------------------------------------------------------- */
/* Receipts                                                              */
/* -------------------------------------------------------------------- */

export function mapReceipt(api: ApiReceipt): Receipt {
  return {
    id: api.id,
    paymentId: api.payment_id,
    issuedAt: api.issued_at,
    studentName: api.student_name,
    studentCode: api.student_code,
    paymentReference: api.payment_reference,
    paymentMethod: api.payment_method,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    amountNpr: api.amount_npr,
  };
}

/* -------------------------------------------------------------------- */
/* Profile / Security                                                    */
/* -------------------------------------------------------------------- */

export function mapAccountSession(api: ApiAccountSession): AccountSession {
  return {
    id: api.id,
    device: api.device,
    browser: api.browser,
    platform: api.platform,
    location: api.location,
    lastActiveAt: api.last_active_at,
    current: api.current,
  };
}

export function mapAccountProfile(api: ApiAccountProfile): AccountProfile {
  return {
    id: api.id,
    name: api.name,
    email: api.email,
    mobile: api.mobile,
    identityCode: api.identity_code,
    avatarUrl: resolveAssetUrl(api.avatar_url),
    twoFactorEnabled: api.two_factor_enabled,
    twoFactorRequired: api.two_factor_required,
    sessions: api.sessions.map(mapAccountSession),
  };
}

/* -------------------------------------------------------------------- */
/* Support                                                               */
/* -------------------------------------------------------------------- */

export function mapSupportCourse(api: ApiSupportCourse): SupportCourse {
  return {
    id: api.id,
    title: api.title,
  };
}

export function mapSupportContact(api: ApiSupportContact): SupportContact {
  return {
    phone: api.phone,
    whatsapp: api.whatsapp,
    email: api.email,
    hours: api.hours,
  };
}

export function mapSupportFaq(api: ApiSupportFaq): SupportFaq {
  return {
    id: api.id,
    question: api.question,
    answer: api.answer,
  };
}

export function mapSupportTicket(api: ApiSupportTicket): SupportTicket {
  return {
    id: api.id,
    reference: api.reference,
    subject: api.subject,
    status: api.status,
    createdAt: api.created_at,
    resolvedAt: api.resolved_at,
    replyCount: api.reply_count,
    updatedAt: api.updated_at,
  };
}

export function mapSupportOverview(api: ApiSupportOverview): SupportOverview {
  return {
    courses: api.courses.map(mapSupportCourse),
    contact: mapSupportContact(api.contact),
    faqs: api.faqs.map(mapSupportFaq),
    tickets: api.tickets.map(mapSupportTicket),
  };
}

/* -------------------------------------------------------------------- */
/* Teacher portal                                                        */
/* -------------------------------------------------------------------- */

export function mapTeacherClassSession(api: ApiTeacherClassSession): TeacherClassSession {
  return {
    id: api.id,
    title: api.title,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    teacherName: api.teacher_name,
    startsAt: api.starts_at,
    endsAt: api.ends_at,
    status: api.status,
    studentsCount: api.students_count,
    instructions: api.instructions,
    attendanceState: api.attendance_state,
    startAvailable: api.start_available,
    canStart: api.can_start,
    canFinalizeAttendance: api.can_finalize_attendance,
    canReopenAttendance: api.can_reopen_attendance,
  };
}

export function mapTeacherBatch(api: ApiTeacherBatch): TeacherBatchSummary {
  return {
    id: api.id,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    studentsCount: api.students_count,
    scheduleSummary: api.schedule_summary,
    syllabusProgressPercent: api.syllabus_progress_percent,
    nextClassAt: api.next_class_at,
    nextClassLabel: api.next_class_label,
    status: api.status,
  };
}

export function mapTeacherFollowUp(api: ApiTeacherFollowUp): TeacherFollowUp {
  return {
    id: api.id,
    title: api.title,
    detail: api.detail,
    href: api.href,
    type: api.type,
  };
}

export function mapTeacherDashboard(api: ApiTeacherDashboard): TeacherDashboard {
  return {
    nextSession: api.next_session ? mapTeacherClassSession(api.next_session) : null,
    metrics: {
      assignedBatches: api.metrics.assigned_batches,
      ongoingBatches: api.metrics.ongoing_batches,
      upcomingBatches: api.metrics.upcoming_batches,
      classesToday: api.metrics.classes_today,
      attendanceActions: api.metrics.attendance_actions,
      activeStudents: api.metrics.active_students,
    },
    todaySessions: api.today_sessions.map(mapTeacherClassSession),
    followUps: api.follow_ups.map(mapTeacherFollowUp),
    batches: api.batches.map(mapTeacherBatch),
  };
}

/* -------------------------------------------------------------------- */
/* Teacher portal — Batches/Classes/Attendance                          */
/* -------------------------------------------------------------------- */

export function mapTeacherBatchStudent(api: ApiTeacherBatchStudent): TeacherBatchStudent {
  return {
    id: api.id,
    studentCode: api.student_code,
    name: api.name,
    mobile: api.mobile,
    email: api.email,
    status: api.status,
    joinedAt: api.joined_at,
  };
}

export function mapTeacherBatchDetail(api: ApiTeacherBatchDetail): TeacherBatchDetail {
  return {
    batch: mapTeacherBatch(api.batch),
    students: api.students.map(mapTeacherBatchStudent),
    counts: {
      classes: api.counts.classes,
      attendancePercent: api.counts.attendance_percent,
      recordings: api.counts.recordings,
      tests: api.counts.tests,
      resources: api.counts.resources,
      announcements: api.counts.announcements,
    },
  };
}

export function mapTeacherRecording(api: ApiTeacherRecording): TeacherRecording {
  return {
    id: api.id,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    title: api.title,
    moduleTitle: api.module_title,
    recordedAt: api.recorded_at,
    releasedAt: api.released_at,
    durationSeconds: api.duration_seconds,
    state: api.state,
    syncMessage: api.sync_message,
    thumbnailUrl: resolveAssetUrl(api.thumbnail_url),
    isPublicWarning: api.is_public_warning,
  };
}

export function mapTeacherResourceFile(api: ApiTeacherResourceFile): TeacherResourceFile {
  return {
    id: api.id,
    courseTitle: api.course_title,
    title: api.title,
    moduleTitle: api.module_title,
    fileType: api.file_type,
    mimeType: api.mime_type,
    sizeBytes: api.size_bytes,
    releasedAt: api.released_at,
    released: api.released,
    downloadCount: api.download_count,
    isPublic: api.is_public,
  };
}

export function mapTeacherTestSummary(api: ApiTeacherTestSummary): TeacherTestSummary {
  return {
    id: api.id,
    title: api.title,
    opensAt: api.opens_at,
    closesAt: api.closes_at,
    durationMinutes: api.duration_minutes,
    submissionsCount: api.submissions_count,
    attemptsAllowed: api.attempts_allowed,
    status: api.status,
  };
}

export function mapTeacherClassSessionDetail(api: ApiTeacherClassSessionDetail): TeacherClassSessionDetail {
  return {
    ...mapTeacherClassSession(api),
    zoomMeetingId: api.zoom_meeting_id,
    zoomSyncStatus: api.zoom_sync_status,
    zoomSyncMessage: api.zoom_sync_message,
    zoomSyncedAt: api.zoom_synced_at,
    fallbackActive: api.fallback_active,
    fallbackNote: api.fallback_note,
  };
}

export function mapTeacherAttendanceOverview(api: ApiTeacherAttendanceOverview): TeacherAttendanceOverview {
  return {
    sessions: api.sessions.map((row) => ({
      id: row.id,
      title: row.title,
      batchTitle: row.batch_title,
      startsAt: row.starts_at,
      studentsCount: row.students_count,
      status: row.status,
    })),
    metrics: {
      awaiting: api.metrics.awaiting,
      finalizedThisWeek: api.metrics.finalized_this_week,
      assignedStudents: api.metrics.assigned_students,
    },
  };
}

export function mapTeacherAttendanceParticipant(api: ApiTeacherAttendanceParticipant): TeacherAttendanceParticipant {
  return {
    studentId: api.student_id,
    studentName: api.student_name,
    participantName: api.participant_name,
    durationSeconds: api.duration_seconds,
    matchConfidence: api.match_confidence,
    attendanceStatus: api.attendance_status,
    overrideReason: api.override_reason,
  };
}

export function mapTeacherAttendanceDetail(api: ApiTeacherAttendanceDetail): TeacherAttendanceDetail {
  return {
    session: mapTeacherClassSession(api.session),
    summary: {
      enrolled: api.summary.enrolled,
      matched: api.summary.matched,
      unmatched: api.summary.unmatched,
      needsReview: api.summary.needs_review,
      finalized: api.summary.finalized,
    },
    participants: api.participants.map(mapTeacherAttendanceParticipant),
  };
}

/* -------------------------------------------------------------------- */
/* Staff portal — Students                                              */
/* -------------------------------------------------------------------- */

export function mapStaffStudent(api: ApiStaffStudent): StaffStudent {
  return {
    id: api.id,
    name: api.name,
    mobile: api.mobile,
    email: api.email,
    studentCode: api.student_code,
    status: api.status,
    currentCourseTitle: api.current_course_title,
    joinedAt: api.joined_at,
  };
}

export function mapStaffStudentCreateResult(api: ApiStaffStudentCreateResponse['data']): StaffStudentCreateResult {
  return {
    id: api.id,
    studentCode: api.student_code ?? null,
    temporaryPassword: api.temporary_password ?? null,
  };
}

export function mapStaffSupportActionResult(api: ApiStaffSupportActionResponse['data']): StaffSupportActionResult {
  return { id: api.id, outcome: api.outcome };
}

/* -------------------------------------------------------------------- */
/* Staff portal — Enrollments                                           */
/* -------------------------------------------------------------------- */

export function mapStaffEnrollment(api: ApiStaffEnrollment): StaffEnrollmentSummary {
  return {
    id: api.id,
    studentName: api.student_name,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    accessEndAt: api.access_end_at || null,
    status: api.status,
  };
}

export function mapStaffEnrollmentDetail(api: ApiStaffEnrollmentDetail): StaffEnrollmentDetail {
  return {
    id: api.id,
    studentId: api.student_id,
    studentName: api.student_name,
    studentCode: api.student_code,
    studentMobile: api.student_mobile,
    studentEmail: api.student_email,
    courseId: api.course_id,
    courseTitle: api.course_title,
    batchId: api.batch_id,
    batchTitle: api.batch_title,
    status: api.status,
    source: api.source,
    accessStartAt: api.access_start_at,
    accessEndAt: api.access_end_at,
    activatedAt: api.activated_at,
    cancelledAt: api.cancelled_at,
    cancellationReason: api.cancellation_reason,
    hasPayment: api.has_payment,
    attendancePercent: api.attendance_percent,
    recordingPercent: api.recording_percent,
    testPercent: api.test_percent,
    overallPercent: api.overall_percent,
    createdAt: api.created_at,
  };
}

/* -------------------------------------------------------------------- */
/* Staff portal — Payment submissions                                   */
/* -------------------------------------------------------------------- */

export function mapStaffPaymentSubmission(api: ApiStaffPaymentSubmission): StaffPaymentSubmission {
  return {
    id: api.id,
    studentName: api.student_name,
    status: api.status,
    expectedAmountNpr: api.expected_amount_npr,
    submittedAmountNpr: api.submitted_amount_npr,
    paymentMethod: api.payment_method,
    transactionReference: api.transaction_reference,
    submittedAt: api.submitted_at,
    rejectionReason: api.rejection_reason,
    proofPreviewAvailable: api.proof_preview_available,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    riskLabel: api.risk_label,
  };
}

export function mapStaffPaymentMethod(api: ApiStaffPaymentMethod): StaffPaymentMethod {
  return { id: api.id, name: api.name, instructions: api.instructions };
}

/* -------------------------------------------------------------------- */
/* Accounting portal — Payment review queue                             */
/* -------------------------------------------------------------------- */

export function mapAccountingPaymentQueueItem(api: ApiAccountingPaymentQueueItem): AccountingPaymentQueueItem {
  return {
    id: api.id,
    studentName: api.student_name,
    status: api.status,
    expectedAmountNpr: api.expected_amount_npr,
    submittedAmountNpr: api.submitted_amount_npr,
    paymentMethod: api.payment_method,
    transactionReference: api.transaction_reference,
    submittedAt: api.submitted_at,
    rejectionReason: api.rejection_reason,
    proofPreviewAvailable: api.proof_preview_available,
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    riskLabel: api.risk_label,
  };
}

export function mapAccountingPaymentDetail(api: ApiAccountingPaymentDetail): AccountingPaymentDetail {
  return {
    id: api.id,
    status: api.status,
    submittedAt: api.submitted_at,
    submittedByName: api.submitted_by_name,
    student: {
      id: api.student.id,
      studentCode: api.student.student_code,
      name: api.student.name,
      mobile: api.student.mobile,
    },
    courseTitle: api.course_title,
    batchTitle: api.batch_title,
    expectedAmountNpr: api.expected_amount_npr,
    submittedAmountNpr: api.submitted_amount_npr,
    paymentMethod: api.payment_method,
    transactionReference: api.transaction_reference,
    paidAt: api.paid_at,
    existingEnrollmentLabel: api.existing_enrollment_label,
    proof: {
      originalName: api.proof.original_name,
      mimeType: api.proof.mime_type,
      sizeLabel: api.proof.size_label,
      available: api.proof.available,
    },
    duplicateCheck: { state: api.duplicate_check.state, message: api.duplicate_check.message },
  };
}

/* -------------------------------------------------------------------- */
/* Accounting portal — Adjustments & Refunds                            */
/* -------------------------------------------------------------------- */

export function mapAccountingAdjustmentItem(api: ApiAccountingAdjustmentItem): AccountingAdjustmentItem {
  return {
    id: api.id,
    paymentId: api.payment_id,
    studentName: api.student_name,
    type: api.type,
    amountNpr: api.amount_npr,
    reason: api.reason,
    createdAt: api.created_at,
    status: api.status,
  };
}

function mapAccountingAdjustmentMetrics(api: ApiAccountingAdjustmentListResponse['data']['metrics']): AccountingAdjustmentMetrics {
  return {
    pending: api.pending,
    completedMonth: api.completed_month,
    refundedMonthNpr: api.refunded_month_npr,
  };
}

export function mapAccountingAdjustmentList(api: ApiAccountingAdjustmentListResponse['data']): AccountingAdjustmentList {
  return {
    items: api.items.map(mapAccountingAdjustmentItem),
    metrics: mapAccountingAdjustmentMetrics(api.metrics),
  };
}

export function mapAccountingRefundItem(api: ApiAccountingRefundItem): AccountingRefundItem {
  return {
    id: api.id,
    paymentId: api.payment_id,
    studentName: api.student_name,
    amountNpr: api.amount_npr,
    reason: api.reason,
    requestedAt: api.requested_at,
    status: api.status,
  };
}

function mapAccountingRefundMetrics(api: ApiAccountingRefundListResponse['data']['metrics']): AccountingRefundMetrics {
  return {
    pending: api.pending,
    completedMonth: api.completed_month,
    completedAmountNpr: api.completed_amount_npr,
    exceptions: api.exceptions,
  };
}

export function mapAccountingRefundList(api: ApiAccountingRefundListResponse['data']): AccountingRefundList {
  return {
    items: api.items.map(mapAccountingRefundItem),
    metrics: mapAccountingRefundMetrics(api.metrics),
  };
}

/* -------------------------------------------------------------------- */
/* Accounting portal — Receipts                                         */
/* -------------------------------------------------------------------- */

export function mapAccountingReceiptItem(api: ApiAccountingReceiptItem): AccountingReceiptItem {
  return {
    id: api.id,
    paymentId: api.payment_id,
    studentName: api.student_name,
    courseTitle: api.course_title,
    amountNpr: api.amount_npr,
    issuedAt: api.issued_at,
    status: api.status,
  };
}

function mapAccountingReceiptMetrics(api: ApiAccountingReceiptListResponse['data']['metrics']): AccountingReceiptMetrics {
  return {
    today: api.today,
    month: api.month,
    adjusted: api.adjusted,
  };
}

export function mapAccountingReceiptList(api: ApiAccountingReceiptListResponse['data']): AccountingReceiptList {
  return {
    items: api.items.map(mapAccountingReceiptItem),
    metrics: mapAccountingReceiptMetrics(api.metrics),
  };
}

/* -------------------------------------------------------------------- */
/* Staff portal — Support inbox                                         */
/* -------------------------------------------------------------------- */

export function mapSupportInboxTicketSummary(api: ApiSupportInboxTicketSummary): SupportInboxTicketSummary {
  return {
    id: api.id,
    reference: api.reference,
    subject: api.subject,
    category: api.category,
    status: api.status,
    priority: api.priority,
    studentName: api.student_name,
    courseTitle: api.course_title,
    assigneeName: api.assignee_name,
    messageCount: api.message_count,
    createdAt: api.created_at,
    updatedAt: api.updated_at,
    resolvedAt: api.resolved_at,
  };
}

function mapSupportInboxMetrics(api: ApiSupportInboxTicketListResponse['data']['metrics']): SupportInboxMetrics {
  return {
    open: api.open,
    pending: api.pending,
    resolvedMonth: api.resolved_month,
    waitingOver2Days: api.waiting_over_2_days,
  };
}

export function mapSupportInboxTicketList(api: ApiSupportInboxTicketListResponse['data']): SupportInboxTicketList {
  return {
    items: api.items.map(mapSupportInboxTicketSummary),
    metrics: mapSupportInboxMetrics(api.metrics),
  };
}

export function mapSupportInboxMessage(api: ApiSupportInboxMessage): SupportInboxMessage {
  return {
    id: api.id,
    body: api.body,
    isInternal: api.is_internal,
    authorName: api.author_name,
    fromStudent: api.from_student,
    createdAt: api.created_at,
  };
}

export function mapSupportInboxTicketDetail(api: ApiSupportInboxTicketDetail): SupportInboxTicketDetail {
  return {
    ...mapSupportInboxTicketSummary(api),
    message: api.message,
    email: api.email,
    mobile: api.mobile,
    resolutionNote: api.resolution_note,
    canManage: api.can_manage,
    messages: api.messages.map(mapSupportInboxMessage),
  };
}

export function mapSupportInboxAssignee(api: ApiSupportInboxAssignee): SupportInboxAssignee {
  return { id: api.id, name: api.name };
}

/* -------------------------------------------------------------------- */
/* Staff portal — Courses/batches (enroll flow pickers)                 */
/* -------------------------------------------------------------------- */

export function mapStaffPickerBatch(api: ApiStaffPickerBatch): StaffPickerBatch {
  return {
    id: api.id,
    title: api.title,
    status: api.status,
    startAt: api.start_at,
    scheduleSummary: api.schedule_summary,
    priceNpr: api.price_npr,
    capacity: api.capacity,
  };
}

export function mapStaffCourseListItem(api: ApiStaffCourseListItem): StaffCourseListItem {
  return {
    id: api.id,
    slug: api.slug,
    title: api.title,
    shortTitle: api.short_title,
    thumbnailUrl: resolveAssetUrl(api.thumbnail_url),
    accessType: api.access_type,
    startingPriceNpr: api.starting_price_npr,
    published: api.published,
    batchesCount: api.batches_count,
    enrollmentsCount: api.enrollments_count,
  };
}

export function mapStaffCourseDetail(api: ApiStaffCourseDetail): StaffCourseDetail {
  return {
    ...mapStaffCourseListItem(api),
    batches: (api.batches ?? []).map(mapStaffPickerBatch),
  };
}

/* -------------------------------------------------------------------- */
/* Admin portal — Dashboard                                             */
/* -------------------------------------------------------------------- */

export function mapAdminDashboard(api: ApiAdminDashboard): AdminDashboard {
  return {
    metrics: {
      activeStudents: api.metrics.active_students,
      activeBatches: api.metrics.active_batches,
      publishedCourses: api.metrics.published_courses,
      categories: api.metrics.categories,
      activeEnrollments: api.metrics.active_enrollments,
      pendingPayments: api.metrics.pending_payments,
      collectionsMonthNpr: api.metrics.collections_month_npr,
      approvedPayments: api.metrics.approved_payments,
    },
    services: api.services.map(
      (service): AdminServiceHealth => ({
        name: service.name,
        healthPercent: service.health_percent,
        status: service.status,
      }),
    ),
    audit: api.audit.map(
      (entry): AdminAuditEntry => ({
        id: entry.id,
        actorLabel: entry.actor_label,
        action: entry.action,
        targetLabel: entry.target_label,
        occurredAt: entry.occurred_at,
        reason: entry.reason,
      }),
    ),
    readiness: {
      brand: api.readiness.brand,
      launchData: api.readiness.launch_data,
      policies: api.readiness.policies,
      technical: api.readiness.technical,
    } satisfies AdminReadiness,
    attention: api.attention.map(
      (item): AdminAttentionItem => ({
        id: item.id,
        title: item.title,
        detail: item.detail,
        href: item.href,
        tone: item.tone,
      }),
    ),
  };
}

/* -------------------------------------------------------------------- */
/* Admin portal — Users                                                 */
/* -------------------------------------------------------------------- */

export function mapAdminUserSummary(api: ApiAdminUserSummary): AdminUserSummary {
  return {
    id: api.id,
    name: api.name,
    email: api.email,
    mobile: api.mobile,
    primaryRole: api.primary_role,
    status: api.status,
    lastSeenAt: api.last_seen_at,
    mfaEnabled: api.mfa_enabled,
  };
}

export function mapAdminUserDetail(api: ApiAdminUserDetail): AdminUserDetail {
  return {
    user: {
      ...mapAdminUserSummary(api.user),
      studentCode: api.user.student_code,
      emailVerified: api.user.email_verified,
    },
    metrics: {
      activeEnrollments: api.metrics.active_enrollments,
      approvedPayments: api.metrics.approved_payments,
      learningProgressPercent: api.metrics.learning_progress_percent,
      lastSignInLabel: api.metrics.last_sign_in_label,
    },
    enrollments: api.enrollments.map((enrollment) => ({
      id: enrollment.id,
      courseTitle: enrollment.course_title,
      batchTitle: enrollment.batch_title,
      accessLabel: enrollment.access_label,
      basisLabel: enrollment.basis_label,
      status: enrollment.status,
    })),
    activity: api.activity.map((entry) => ({
      id: entry.id,
      occurredAt: entry.occurred_at,
      action: entry.action,
      detail: entry.detail,
    })),
  };
}

export function mapAdminUserCreateResult(api: ApiAdminUserCreateResponse['data']): AdminUserCreateResult {
  return {
    id: api.id,
    staffCode: api.staff_code ?? null,
    temporaryPassword: api.temporary_password ?? null,
  };
}

export function mapAdminUserActionResult(api: ApiAdminUserActionResponse['data']): AdminUserActionResult {
  return { status: api.status };
}

/* -------------------------------------------------------------------- */
/* Admin portal — Categories                                            */
/* -------------------------------------------------------------------- */

export function mapAdminCategory(api: ApiAdminCategory): AdminCategory {
  return {
    id: api.id,
    name: api.name,
    slug: api.slug,
    description: api.description,
    sortOrder: api.sort_order,
    isActive: api.is_active,
    courseCount: api.course_count,
  };
}

/* -------------------------------------------------------------------- */
/* Admin portal — Courses                                               */
/* -------------------------------------------------------------------- */

export function mapAdminCourse(api: ApiAdminCourse): AdminCourse {
  return {
    id: api.id,
    slug: api.slug,
    code: api.code,
    title: api.title,
    shortTitle: api.short_title,
    shortDescription: api.short_description,
    description: api.description,
    category: api.category,
    thumbnailUrl: resolveAssetUrl(api.thumbnail_url),
    accessType: api.access_type,
    startingPriceNpr: api.starting_price_npr,
    originalPriceNpr: api.original_price_npr,
    published: api.published,
    features: api.features,
    availableBatches: api.available_batches,
  };
}

/** `uploadThumbnail()`/`deleteThumbnail()`'s `thumbnail_url` result field. */
export function mapAdminCourseThumbnailUrl(api: { thumbnail_url: string | null }): string | undefined {
  return resolveAssetUrl(api.thumbnail_url);
}

/* -------------------------------------------------------------------- */
/* Admin portal — Batches, Teacher directory (picker only)              */
/* -------------------------------------------------------------------- */

export function mapAdminBatch(api: ApiAdminBatch): AdminBatch {
  return {
    id: api.id,
    title: api.title,
    courseTitle: api.course_title,
    teacherName: api.teacher_name,
    teacherNames: api.teacher_names,
    scheduleSummary: api.schedule_summary,
    studentsCount: api.students_count,
    capacity: api.capacity,
    startAt: api.start_at,
    endAt: api.end_at,
    status: api.status,
    courseId: api.course_id,
    teacherIds: api.teacher_ids,
    startDate: api.start_date,
    endDate: api.end_date,
    accessUntilDate: api.access_until_date,
    priceNpr: api.price_npr,
  };
}

/* -------------------------------------------------------------------- */
/* Admin portal — Announcements                                         */
/* -------------------------------------------------------------------- */

export function mapAdminAnnouncement(api: ApiAdminAnnouncement): AdminAnnouncement {
  return {
    id: api.id,
    title: api.title,
    audienceLabel: api.audience_label,
    authorName: api.author_name,
    channelLabel: api.channel_label,
    scheduledLabel: api.scheduled_label,
    status: api.status,
  };
}

export function mapAdminAnnouncementList(api: ApiAdminAnnouncementListResponse['data']): AdminAnnouncementList {
  return {
    items: api.items.map(mapAdminAnnouncement),
    metrics: {
      publishedMonth: api.metrics.published_month,
      scheduled: api.metrics.scheduled,
      nextScheduledLabel: api.metrics.next_scheduled_label,
      deliveryRatePercent: api.metrics.delivery_rate_percent,
    },
  };
}

/* -------------------------------------------------------------------- */
/* Admin portal — FAQs                                                  */
/* -------------------------------------------------------------------- */

export function mapAdminFaq(api: ApiAdminFaq): AdminFaq {
  return {
    id: api.id,
    question: api.question,
    answer: api.answer,
    category: api.category,
    sortOrder: api.sort_order,
    isPublished: api.is_published,
  };
}

/** See `ApiAdminTeacher`'s comment — `user_id`, never `id`, is the real `users.id`. */
export function mapAdminTeacher(api: ApiAdminTeacher): AdminTeacher {
  return {
    id: api.user_id,
    name: api.name,
  };
}

/* -------------------------------------------------------------------- */
/* Admin portal — Audit Log                                             */
/* -------------------------------------------------------------------- */

export function mapAdminAuditLogEntry(api: ApiAdminAuditLogEntry): AdminAuditLogEntry {
  return {
    id: api.id,
    actorLabel: api.actor_label,
    action: api.action,
    targetLabel: api.target_label,
    occurredAt: api.occurred_at,
    reason: api.reason,
  };
}

/* -------------------------------------------------------------------- */
/* Admin portal — Reports                                               */
/*                                                                       */
/* No adapters here on purpose: `ReportController`'s three endpoints     */
/* build their JSON by hand and already emit camelCase keys, unlike      */
/* every other admin endpoint (which goes through a Resource class and   */
/* needs the usual snake_case -> camelCase mapping above). The           */
/* `Api*ReportRow` DTOs in api-dtos.ts are used directly as the Reports  */
/* screen's data type instead of being round-tripped through a          */
/* same-shaped domain type for no reason.                                */
/* -------------------------------------------------------------------- */
