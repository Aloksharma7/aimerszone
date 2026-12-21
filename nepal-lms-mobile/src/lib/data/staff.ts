/**
 * `/staff/*` — the enrollment-office portal. Verified directly against
 * `Api/V1/Staff/{StudentController,EnrollmentController,PaymentSubmissionController,CourseController}.php`
 * on the backend (no API-CONTRACT.md/DESIGN-SYSTEM.md entry exists for this
 * portal yet — Student was the only one those docs cover). One function per
 * API area, called only from `src/hooks/use-staff-*.ts`, mirroring the
 * pattern in `src/lib/data/teacher.ts`.
 *
 * Out of scope here (a different route prefix / permission split, per the
 * backend's own `PaymentPolicy`): approving/rejecting payments, refunds,
 * and anything under `/accounting/*`.
 */
import { apiFetch } from '@/lib/api/client';

import type {
  ApiStaffCourseDetailResponse,
  ApiStaffCourseListResponse,
  ApiStaffEnrollmentCancelPayload,
  ApiStaffEnrollmentCancelResponse,
  ApiStaffEnrollmentDetailResponse,
  ApiStaffEnrollmentListResponse,
  ApiStaffPaymentMethodListResponse,
  ApiStaffPaymentNotifyPayload,
  ApiStaffPaymentNotifyResponse,
  ApiStaffPaymentProofResponse,
  ApiStaffPaymentSubmissionCreateFields,
  ApiStaffPaymentSubmissionCreateResponse,
  ApiStaffPaymentSubmissionDetailResponse,
  ApiStaffPaymentSubmissionListResponse,
  ApiStaffStudentCreatePayload,
  ApiStaffStudentCreateResponse,
  ApiStaffStudentDetailResponse,
  ApiStaffStudentListResponse,
  ApiStaffSupportActionPayload,
  ApiStaffSupportActionResponse,
} from './api-dtos';

/* -------------------------------------------------------------------- */
/* Students                                                              */
/* -------------------------------------------------------------------- */

export type FetchStaffStudentsParams = {
  q?: string;
  status?: string;
  page?: number;
};

/** `GET /staff/students` — searchable (`?q=`), status-filterable, paginated. */
export function fetchStaffStudents(params: FetchStaffStudentsParams = {}) {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.status) query.set('status', params.status);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiStaffStudentListResponse>(`/staff/students${suffix}`);
}

export function fetchStaffStudent(studentId: string) {
  return apiFetch<ApiStaffStudentDetailResponse>(`/staff/students/${studentId}`);
}

export type CreateStaffStudentPayload = {
  name: string;
  mobile: string;
  email?: string;
  preferredLanguage?: 'en' | 'ne';
  passwordSetupMethod: 'link' | 'temporary';
  inquiry?: string;
  internalNote?: string;
};

/** `POST /staff/students` — 201; a `temporary_password` in the response (when that setup method was chosen) is shown exactly once, never re-fetchable. */
export function createStaffStudent(payload: CreateStaffStudentPayload) {
  const body: ApiStaffStudentCreatePayload = {
    name: payload.name,
    mobile: payload.mobile,
    email: payload.email || undefined,
    preferred_language: payload.preferredLanguage,
    password_setup_method: payload.passwordSetupMethod,
    inquiry: payload.inquiry || undefined,
    internal_note: payload.internalNote || undefined,
  };
  return apiFetch<ApiStaffStudentCreateResponse>('/staff/students', { method: 'POST', body });
}

export type StaffSupportActionInput = {
  action: 'password-reset' | 'contact-correction' | 'revoke-sessions';
  reason: string;
};

/** `POST /staff/students/{student}/support-actions` — password-reset | contact-correction | revoke-sessions, each audited with a required reason. */
export function submitStaffSupportAction(studentId: string, payload: StaffSupportActionInput) {
  const body: ApiStaffSupportActionPayload = { action: payload.action, reason: payload.reason };
  return apiFetch<ApiStaffSupportActionResponse>(`/staff/students/${studentId}/support-actions`, { method: 'POST', body });
}

/* -------------------------------------------------------------------- */
/* Enrollments                                                          */
/* -------------------------------------------------------------------- */

export type FetchStaffEnrollmentsParams = {
  status?: string;
  batchId?: string;
  page?: number;
};

/** `GET /staff/enrollments` — filterable by `status`/`batch_id`, paginated. */
export function fetchStaffEnrollments(params: FetchStaffEnrollmentsParams = {}) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.batchId) query.set('batch_id', params.batchId);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiStaffEnrollmentListResponse>(`/staff/enrollments${suffix}`);
}

export function fetchStaffEnrollment(enrollmentId: string) {
  return apiFetch<ApiStaffEnrollmentDetailResponse>(`/staff/enrollments/${enrollmentId}`);
}

/**
 * `POST /staff/enrollments/{enrollment}/cancel` — the everyday "remove this
 * seat" action; 409 `already_cancelled` if it's already cancelled. The
 * permanent `destroy()` escape hatch is deliberately never wired up here —
 * the backend's own docblock frames it as a rare, dangerous action, not a
 * normal staff one (it also 409s `enrollment_has_payment` whenever a real
 * payment is behind the seat, which is true for most real enrollments).
 */
export function cancelStaffEnrollment(enrollmentId: string, reason: string) {
  const body: ApiStaffEnrollmentCancelPayload = { reason };
  return apiFetch<ApiStaffEnrollmentCancelResponse>(`/staff/enrollments/${enrollmentId}/cancel`, { method: 'POST', body });
}

/* -------------------------------------------------------------------- */
/* Payment submissions — the enroll flow                                */
/* -------------------------------------------------------------------- */

export type FetchStaffPaymentSubmissionsParams = {
  status?: string;
  page?: number;
};

/** `GET /staff/payment-submissions` — payments *this staff member has captured*, not the accounting review queue (a different permission/portal). */
export function fetchStaffPaymentSubmissions(params: FetchStaffPaymentSubmissionsParams = {}) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiStaffPaymentSubmissionListResponse>(`/staff/payment-submissions${suffix}`);
}

export function fetchStaffPaymentSubmission(paymentId: string) {
  return apiFetch<ApiStaffPaymentSubmissionDetailResponse>(`/staff/payment-submissions/${paymentId}`);
}

export type CreateStaffPaymentSubmissionPayload = {
  studentId: string;
  courseId: string;
  batchId?: string;
  paymentMethod: string;
  amountNpr: number;
  payerName: string;
  transactionReference?: string;
  paymentDate: string;
  internalNote?: string;
  status: 'draft' | 'submitted';
  proof?: { uri: string; fileName: string; mimeType: string };
};

/**
 * `POST /staff/payment-submissions` — multipart (`proof` is required only
 * when `status: 'submitted'`; a `draft` capture can be parked without one).
 * `amount_npr: 0` is a real, valid value (a genuine fee waiver), never
 * treated as "empty" client-side.
 */
export function createStaffPaymentSubmission(payload: CreateStaffPaymentSubmissionPayload) {
  const form = new FormData();
  const fields: ApiStaffPaymentSubmissionCreateFields = {
    student_id: payload.studentId,
    course_id: payload.courseId,
    batch_id: payload.batchId,
    payment_method: payload.paymentMethod,
    amount_npr: payload.amountNpr,
    payer_name: payload.payerName,
    transaction_reference: payload.transactionReference,
    payment_date: payload.paymentDate,
    internal_note: payload.internalNote,
    status: payload.status,
  };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) form.append(key, String(value));
  }
  if (payload.proof) {
    form.append('proof', { uri: payload.proof.uri, name: payload.proof.fileName, type: payload.proof.mimeType } as unknown as Blob);
  }
  return apiFetch<ApiStaffPaymentSubmissionCreateResponse>('/staff/payment-submissions', { method: 'POST', body: form });
}

/** Always mints a fresh signed URL — never reuse a cached one (CODING-STANDARDS.md's rule for every proof/destination endpoint). */
export function fetchStaffPaymentProof(paymentId: string) {
  return apiFetch<ApiStaffPaymentProofResponse>(`/staff/payment-submissions/${paymentId}/proof`, { method: 'POST' });
}

/** Records that the student was chased about a pending/rejected payment — no state change, just an audited note. */
export function notifyStaffPaymentStudent(paymentId: string, note?: string) {
  const body: ApiStaffPaymentNotifyPayload = { note: note || undefined };
  return apiFetch<ApiStaffPaymentNotifyResponse>(`/staff/payment-submissions/${paymentId}/notify`, { method: 'POST', body });
}

/* -------------------------------------------------------------------- */
/* Courses/batches — enroll flow pickers                                */
/* -------------------------------------------------------------------- */

export type FetchStaffCoursesParams = {
  q?: string;
  page?: number;
};

/** `GET /staff/courses` — the course picker's own search; no separate batch-list endpoint exists under `staff`, batches only come from a course's own `show()`. */
export function fetchStaffCourses(params: FetchStaffCoursesParams = {}) {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiStaffCourseListResponse>(`/staff/courses${suffix}`);
}

/** `GET /staff/courses/{course}` — `CourseDetailResource`, always with `batches` loaded; the enroll flow's batch picker source once a course is chosen. */
export function fetchStaffCourse(courseId: string) {
  return apiFetch<ApiStaffCourseDetailResponse>(`/staff/courses/${courseId}`);
}

/**
 * `GET /public/payment-methods` — no staff-specific equivalent exists (see
 * `routes/api.php`); this is the same published list `/payment-instructions`
 * shows, reused here for the enroll flow's payment-method chip picker.
 */
export function fetchStaffPaymentMethods() {
  return apiFetch<ApiStaffPaymentMethodListResponse>('/public/payment-methods');
}
