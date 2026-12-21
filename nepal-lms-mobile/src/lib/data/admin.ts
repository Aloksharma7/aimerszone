/**
 * `/admin/*` — Dashboard, Users, Categories, Courses, Batches,
 * Announcements, FAQs, Audit Log, and Reports (plus the Teacher directory
 * endpoint, used only as the batch form's teacher picker). See
 * `api-dtos.ts`'s matching comment for the full out-of-scope list: Classes
 * is separate — Admin reuses the Teacher portal's own data layer wholesale
 * (`lib/data/teacher.ts`) rather than getting its own functions here.
 * Integrations, Roles, Platform Settings remain out of scope; syllabus
 * authoring and the rare permanent-delete action are also skipped for
 * Courses and Batches specifically. Verified directly against
 * `Api/V1/Admin/{DashboardController,UserController,CategoryController,
 * CourseController,BatchController,TeacherController,
 * AnnouncementController,FaqController,AuditLogController,
 * ReportController}.php` on the backend (no API-CONTRACT.md/
 * DESIGN-SYSTEM.md entry exists for this portal yet).
 * One function per API area, called only from `src/hooks/use-admin-*.ts`,
 * mirroring the pattern in `lib/data/staff.ts`.
 */
import { apiFetch } from '@/lib/api/client';

import type {
  ApiAdminAcademicReportResponse,
  ApiAdminAnnouncementAudience,
  ApiAdminAnnouncementChannel,
  ApiAdminAnnouncementCreatePayload,
  ApiAdminAnnouncementCreateResponse,
  ApiAdminAnnouncementDeleteResponse,
  ApiAdminAnnouncementListResponse,
  ApiAdminAnnouncementStatus,
  ApiAdminAnnouncementUpdatePayload,
  ApiAdminAnnouncementUpdateResponse,
  ApiAdminAuditActionGroup,
  ApiAdminAuditLogListResponse,
  ApiAdminBatchArchiveResponse,
  ApiAdminBatchCreateResponse,
  ApiAdminBatchDetailResponse,
  ApiAdminBatchListResponse,
  ApiAdminBatchRestoreResponse,
  ApiAdminBatchStatus,
  ApiAdminBatchUpdateResponse,
  ApiAdminBatchUpsertPayload,
  ApiAdminCategoryCreateResponse,
  ApiAdminCategoryDeleteResponse,
  ApiAdminCategoryListResponse,
  ApiAdminCategoryUpdateResponse,
  ApiAdminCategoryUpsertPayload,
  ApiAdminCourseArchiveResponse,
  ApiAdminCourseCreateResponse,
  ApiAdminCourseDetailResponse,
  ApiAdminCourseFeature,
  ApiAdminCourseListResponse,
  ApiAdminCourseRestoreResponse,
  ApiAdminCourseThumbnailDeleteResponse,
  ApiAdminCourseThumbnailResponse,
  ApiAdminCourseUpdateResponse,
  ApiAdminCourseUpsertPayload,
  ApiAdminDashboardResponse,
  ApiAdminEnrollmentReportResponse,
  ApiAdminFaqCreateResponse,
  ApiAdminFaqDeleteResponse,
  ApiAdminFaqListResponse,
  ApiAdminFaqUpdateResponse,
  ApiAdminFaqUpsertPayload,
  ApiAdminFinanceReportResponse,
  ApiAdminTeacherListResponse,
  ApiAdminUserActionPayload,
  ApiAdminUserActionResponse,
  ApiAdminUserActionType,
  ApiAdminUserArchivePayload,
  ApiAdminUserArchiveResponse,
  ApiAdminUserCreatePayload,
  ApiAdminUserCreateResponse,
  ApiAdminUserDetailResponse,
  ApiAdminUserListResponse,
  ApiAdminUserUpdatePayload,
  ApiAdminUserUpdateResponse,
} from './api-dtos';

/* -------------------------------------------------------------------- */
/* Dashboard                                                             */
/* -------------------------------------------------------------------- */

/** `GET /admin/dashboard` (`Admin\DashboardController::__invoke()`) — metrics/services/audit/readiness are cached briefly server-side; `attention` is always recomputed fresh, same feed the notification bell uses. */
export function fetchAdminDashboard() {
  return apiFetch<ApiAdminDashboardResponse>('/admin/dashboard');
}

/* -------------------------------------------------------------------- */
/* Users                                                                 */
/* -------------------------------------------------------------------- */

export type FetchAdminUsersParams = {
  q?: string;
  role?: string;
  status?: string;
  page?: number;
};

/** `GET /admin/users` — searchable (`?q=`), role- and status-filterable, paginated. */
export function fetchAdminUsers(params: FetchAdminUsersParams = {}) {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.role) query.set('role', params.role);
  if (params.status) query.set('status', params.status);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiAdminUserListResponse>(`/admin/users${suffix}`);
}

export function fetchAdminUser(userId: string) {
  return apiFetch<ApiAdminUserDetailResponse>(`/admin/users/${userId}`);
}

export type CreateAdminUserPayload = {
  name: string;
  email: string;
  mobile?: string;
  primaryRole: 'student' | 'teacher' | 'staff' | 'admin' | 'super_admin';
  staffCode?: string;
  language?: 'en' | 'ne';
  passwordSetupMethod: 'link' | 'temporary';
};

/**
 * `POST /admin/users` — 201; `403 admin_role_assignment_blocked` when a
 * non-Super-Admin tries to grant Admin/Super Admin. Response includes a
 * one-time `temporary_password` only when that setup method was chosen —
 * never re-fetchable afterwards.
 */
export function createAdminUser(payload: CreateAdminUserPayload) {
  const body: ApiAdminUserCreatePayload = {
    name: payload.name,
    email: payload.email,
    mobile: payload.mobile || undefined,
    primary_role: payload.primaryRole,
    staff_code: payload.staffCode || undefined,
    language: payload.language,
    password_setup_method: payload.passwordSetupMethod,
  };
  return apiFetch<ApiAdminUserCreateResponse>('/admin/users', { method: 'POST', body });
}

export type UpdateAdminUserPayload = {
  name?: string;
  email?: string;
  mobile?: string;
  primaryRole?: 'student' | 'teacher' | 'staff' | 'admin' | 'super_admin';
  language?: string;
};

/** `PATCH /admin/users/{user}` — `409 self_demotion_blocked` if an admin-tier actor removes their own admin-tier role; `403 admin_role_assignment_blocked` for a non-Super-Admin granting Admin/Super Admin. */
export function updateAdminUser(userId: string, payload: UpdateAdminUserPayload) {
  const body: ApiAdminUserUpdatePayload = {
    name: payload.name,
    email: payload.email,
    mobile: payload.mobile,
    primary_role: payload.primaryRole,
    language: payload.language,
  };
  return apiFetch<ApiAdminUserUpdateResponse>(`/admin/users/${userId}`, { method: 'PATCH', body });
}

/**
 * `POST /admin/users/{user}/actions/{action}` — one endpoint for all five
 * lifecycle actions (`password-reset`, `revoke-sessions`, `mfa-reset`,
 * `suspend`, `reactivate`). `reason` is required by the backend for
 * suspend/reactivate/mfa-reset (`422 reason_required` otherwise); `suspend`
 * and `mfa-reset` also 409 `self_action_blocked` on the actor's own
 * account, and `suspend` can 409 `user_has_active_access` or
 * `user_is_sole_batch_teacher`.
 */
export function submitAdminUserAction(userId: string, action: ApiAdminUserActionType, reason?: string) {
  const body: ApiAdminUserActionPayload = { reason: reason || undefined };
  return apiFetch<ApiAdminUserActionResponse>(`/admin/users/${userId}/actions/${action}`, { method: 'POST', body });
}

/**
 * `DELETE /admin/users/{user}` — archive (soft, reversible by support only),
 * never a real delete. `409 cannot_archive_self` / `last_administrator` /
 * `user_has_active_access` / `user_is_sole_batch_teacher`.
 */
export function archiveAdminUser(userId: string, reason?: string) {
  const body: ApiAdminUserArchivePayload = { reason: reason || undefined };
  return apiFetch<ApiAdminUserArchiveResponse>(`/admin/users/${userId}`, { method: 'DELETE', body });
}

/* -------------------------------------------------------------------- */
/* Categories                                                            */
/* -------------------------------------------------------------------- */

/** `GET /admin/categories` — flat, unpaginated; includes inactive categories, unlike the public catalogue endpoint. */
export function fetchAdminCategories() {
  return apiFetch<ApiAdminCategoryListResponse>('/admin/categories');
}

export type UpsertAdminCategoryPayload = {
  name?: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
};

export function createAdminCategory(payload: UpsertAdminCategoryPayload) {
  const body: ApiAdminCategoryUpsertPayload = {
    name: payload.name,
    slug: payload.slug || undefined,
    description: payload.description,
    sort_order: payload.sortOrder,
    is_active: payload.isActive,
  };
  return apiFetch<ApiAdminCategoryCreateResponse>('/admin/categories', { method: 'POST', body });
}

export function updateAdminCategory(categoryId: string, payload: UpsertAdminCategoryPayload) {
  const body: ApiAdminCategoryUpsertPayload = {
    name: payload.name,
    slug: payload.slug || undefined,
    description: payload.description,
    sort_order: payload.sortOrder,
    is_active: payload.isActive,
  };
  return apiFetch<ApiAdminCategoryUpdateResponse>(`/admin/categories/${categoryId}`, { method: 'PATCH', body });
}

/** `409 category_in_use` if the category still has courses — the UI disables the delete action ahead of time using `courseCount` rather than only reacting to a failed attempt. */
export function deleteAdminCategory(categoryId: string) {
  return apiFetch<ApiAdminCategoryDeleteResponse>(`/admin/categories/${categoryId}`, { method: 'DELETE' });
}

/* -------------------------------------------------------------------- */
/* Courses                                                               */
/* -------------------------------------------------------------------- */

export type FetchAdminCoursesParams = {
  q?: string;
  /**
   * `status=archived` means soft-deleted (`Course::onlyTrashed()`) — a
   * different concept from the `draft`/`published` `CourseStatus` values
   * also accepted here. `CourseController::index()` special-cases the
   * string itself rather than exposing a separate query param, so this
   * passes straight through.
   */
  status?: 'published' | 'draft' | 'archived';
  categoryId?: string;
  page?: number;
};

/** `GET /admin/courses` — searchable (`?q=`), status- and category-filterable, paginated. Returns drafts and archived courses too, unlike the public catalogue. */
export function fetchAdminCourses(params: FetchAdminCoursesParams = {}) {
  const query = new URLSearchParams();
  if (params.q) query.set('q', params.q);
  if (params.status) query.set('status', params.status);
  if (params.categoryId) query.set('category_id', params.categoryId);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiAdminCourseListResponse>(`/admin/courses${suffix}`);
}

/** `GET /admin/courses/{course}` — slug or id. */
export function fetchAdminCourse(courseId: string) {
  return apiFetch<ApiAdminCourseDetailResponse>(`/admin/courses/${courseId}`);
}

export type UpsertAdminCoursePayload = {
  title?: string;
  slug?: string;
  code?: string | null;
  categoryId?: string | null;
  shortTitle?: string | null;
  shortDescription?: string | null;
  description?: string | null;
  accessType?: 'free' | 'paid';
  priceNpr?: number;
  originalPriceNpr?: number | null;
  /** A plain URL string — the alternative to the multipart `uploadAdminCourseThumbnail()` below; both write the same column. */
  thumbnailUrl?: string | null;
  features?: ApiAdminCourseFeature[];
  published?: boolean;
};

/**
 * `JSON.stringify` drops any key whose value is `undefined` but keeps an
 * explicit `null`, which is exactly the "sometimes" (leave untouched) vs.
 * "nullable, sent as null" (clear it) distinction `CourseController::
 * validated()` needs — so this only needs to shape the keys, not filter
 * `undefined` out itself.
 */
function toAdminCourseUpsertBody(payload: UpsertAdminCoursePayload): ApiAdminCourseUpsertPayload {
  return {
    title: payload.title,
    slug: payload.slug,
    code: payload.code,
    category_id: payload.categoryId,
    short_title: payload.shortTitle,
    short_description: payload.shortDescription,
    description: payload.description,
    access_type: payload.accessType,
    price_npr: payload.priceNpr,
    original_price_npr: payload.originalPriceNpr,
    thumbnail_url: payload.thumbnailUrl,
    features: payload.features,
    published: payload.published,
  };
}

/** `POST /admin/courses` — 201; `title`/`slug`/`access_type` required, everything else optional. */
export function createAdminCourse(payload: UpsertAdminCoursePayload) {
  return apiFetch<ApiAdminCourseCreateResponse>('/admin/courses', { method: 'POST', body: toAdminCourseUpsertBody(payload) });
}

/**
 * `PATCH /admin/courses/{course}` — every field `sometimes`. `published`
 * is a real state transition server-side (moves `status` and
 * `published_at` together), not just a flag flip, so this is safe to call
 * with just `{ published }` for the detail screen's live toggle.
 */
export function updateAdminCourse(courseId: string, payload: UpsertAdminCoursePayload) {
  return apiFetch<ApiAdminCourseUpdateResponse>(`/admin/courses/${courseId}`, { method: 'PATCH', body: toAdminCourseUpsertBody(payload) });
}

/**
 * `POST /admin/courses/{course}/thumbnail` — multipart; needs an existing
 * course id, so only reachable once a course has already been created
 * (same two-step create-then-upload sequencing as `/account/avatar`).
 */
export function uploadAdminCourseThumbnail(courseId: string, uri: string, fileName: string, mimeType: string) {
  const form = new FormData();
  form.append('thumbnail', { uri, name: fileName, type: mimeType } as unknown as Blob);
  return apiFetch<ApiAdminCourseThumbnailResponse>(`/admin/courses/${courseId}/thumbnail`, { method: 'POST', body: form });
}

export function deleteAdminCourseThumbnail(courseId: string) {
  return apiFetch<ApiAdminCourseThumbnailDeleteResponse>(`/admin/courses/${courseId}/thumbnail`, { method: 'DELETE' });
}

/**
 * `DELETE /admin/courses/{course}` — archive (soft, reversible via
 * `restoreAdminCourse()`), never a real delete. `409 course_in_use`
 * (active enrollments) / `course_has_open_batches` — surfaced verbatim.
 */
export function archiveAdminCourse(courseId: string) {
  return apiFetch<ApiAdminCourseArchiveResponse>(`/admin/courses/${courseId}`, { method: 'DELETE' });
}

/** `POST /admin/courses/{course}/restore` — brings an archived course back exactly as it was. */
export function restoreAdminCourse(courseId: string) {
  return apiFetch<ApiAdminCourseRestoreResponse>(`/admin/courses/${courseId}/restore`, { method: 'POST' });
}

// `forceDestroy()` (`DELETE /admin/courses/{course}/permanent`) is
// deliberately not wired up here — see `admin-course-form.tsx`'s header
// comment for why.

/* -------------------------------------------------------------------- */
/* Batches                                                               */
/* -------------------------------------------------------------------- */

export type FetchAdminBatchesParams = {
  /**
   * `status=archived` means soft-deleted (`Batch::onlyTrashed()`) — a
   * different concept from the `ApiAdminBatchStatus` values also accepted
   * here, same "archived" overload `CourseController::index()` uses.
   */
  status?: ApiAdminBatchStatus | 'archived';
  courseId?: string;
  page?: number;
};

/** `GET /admin/batches` — status- and course-filterable, paginated. */
export function fetchAdminBatches(params: FetchAdminBatchesParams = {}) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.courseId) query.set('course_id', params.courseId);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiAdminBatchListResponse>(`/admin/batches${suffix}`);
}

/** `GET /admin/batches/{batch}` — resolves against the non-trashed scope only, same as `show()`/`update()` for Courses; an archived batch's detail screen 404s. */
export function fetchAdminBatch(batchId: string) {
  return apiFetch<ApiAdminBatchDetailResponse>(`/admin/batches/${batchId}`);
}

export type UpsertAdminBatchPayload = {
  courseId?: string;
  title?: string;
  code?: string | null;
  status?: ApiAdminBatchStatus;
  startAt?: string | null;
  endAt?: string | null;
  accessUntil?: string | null;
  scheduleSummary?: string | null;
  priceNpr?: number;
  capacity?: number | null;
  teacherIds?: string[];
};

/**
 * Same `undefined`-drops-the-key / explicit-`null`-clears-it shaping as
 * `toAdminCourseUpsertBody` — see that function's comment.
 */
function toAdminBatchUpsertBody(payload: UpsertAdminBatchPayload): ApiAdminBatchUpsertPayload {
  return {
    course_id: payload.courseId,
    title: payload.title,
    code: payload.code,
    status: payload.status,
    start_at: payload.startAt,
    end_at: payload.endAt,
    access_until: payload.accessUntil,
    schedule_summary: payload.scheduleSummary,
    price_npr: payload.priceNpr,
    capacity: payload.capacity,
    teacher_ids: payload.teacherIds,
  };
}

/** `POST /admin/batches` — 201; `course_id`/`title` required, everything else optional (including `teacher_ids`, though the form itself always requires at least one). */
export function createAdminBatch(payload: UpsertAdminBatchPayload) {
  return apiFetch<ApiAdminBatchCreateResponse>('/admin/batches', { method: 'POST', body: toAdminBatchUpsertBody(payload) });
}

/** `PATCH /admin/batches/{batch}` — every field `sometimes`. */
export function updateAdminBatch(batchId: string, payload: UpsertAdminBatchPayload) {
  return apiFetch<ApiAdminBatchUpdateResponse>(`/admin/batches/${batchId}`, { method: 'PATCH', body: toAdminBatchUpsertBody(payload) });
}

/**
 * `DELETE /admin/batches/{batch}` — archive (soft, reversible via
 * `restoreAdminBatch()`), never a real delete. `409 batch_in_use` (active
 * students) / `batch_has_pending_payments` — surfaced verbatim.
 */
export function archiveAdminBatch(batchId: string) {
  return apiFetch<ApiAdminBatchArchiveResponse>(`/admin/batches/${batchId}`, { method: 'DELETE' });
}

/** `POST /admin/batches/{batch}/restore` — brings an archived batch back exactly as it was. */
export function restoreAdminBatch(batchId: string) {
  return apiFetch<ApiAdminBatchRestoreResponse>(`/admin/batches/${batchId}/restore`, { method: 'POST' });
}

// `forceDestroy()` (`DELETE /admin/batches/{batch}/permanent`) is
// deliberately not wired up here — same reasoning as Courses' own
// `forceDestroy()` above: rare, irreversible, and Archive already covers
// the real need.

/* -------------------------------------------------------------------- */
/* Teacher directory (batch form's teacher picker only)                 */
/* -------------------------------------------------------------------- */

/**
 * `GET /admin/teachers` — the admin-only faculty directory (includes
 * teachers without a public profile, unlike `/public/teachers`), used here
 * solely as the batch form's teacher-picker source. Defaults to page 1 at
 * the backend's max page size (100) — deliberately not paginated further
 * here, matching how the Categories picker is also treated as a flat list;
 * an institution with more than 100 teacher accounts would need this
 * revisited.
 */
export function fetchAdminTeachers() {
  return apiFetch<ApiAdminTeacherListResponse>('/admin/teachers');
}

/* -------------------------------------------------------------------- */
/* Announcements                                                        */
/* -------------------------------------------------------------------- */

/** `GET /admin/announcements` — flat, unpaginated (capped at 100 server-side, newest first). */
export function fetchAdminAnnouncements() {
  return apiFetch<ApiAdminAnnouncementListResponse>('/admin/announcements');
}

export type CreateAdminAnnouncementPayload = {
  title: string;
  summary?: string;
  body: string;
  audience: ApiAdminAnnouncementAudience;
  courseId?: string;
  batchId?: string;
  roleKey?: string;
  channel?: ApiAdminAnnouncementChannel;
  /** Distinct from scheduling — see `ApiAdminAnnouncementCreatePayload`'s comment on the "Save draft" bug this replaces. */
  status?: 'draft' | 'published';
  publishAt?: string;
  pinned?: boolean;
  link?: string;
};

/**
 * `POST /admin/announcements` — 201. `course_id`/`batch_id`/`role_key` are
 * only sent when they match the chosen `audience`, matching the backend's
 * own `required_if` validation (sending a stray `course_id` for a
 * `role`-audience announcement is harmless server-side, but omitting the
 * mismatched ones here keeps the payload honest).
 */
export function createAdminAnnouncement(payload: CreateAdminAnnouncementPayload) {
  const body: ApiAdminAnnouncementCreatePayload = {
    title: payload.title,
    summary: payload.summary || undefined,
    body: payload.body,
    audience: payload.audience,
    course_id: payload.audience === 'course' ? payload.courseId : undefined,
    batch_id: payload.audience === 'batch' ? payload.batchId : undefined,
    role_key: payload.audience === 'role' ? payload.roleKey : undefined,
    channel: payload.channel,
    status: payload.status,
    publish_at: payload.publishAt,
    pinned: payload.pinned,
    link: payload.link || undefined,
  };
  return apiFetch<ApiAdminAnnouncementCreateResponse>('/admin/announcements', { method: 'POST', body });
}

export type UpdateAdminAnnouncementPayload = {
  title?: string;
  summary?: string | null;
  body?: string;
  pinned?: boolean;
  status?: ApiAdminAnnouncementStatus;
};

/** `PATCH /admin/announcements/{announcement}` — every field `sometimes`; audience/channel/schedule can't be changed after creation. */
export function updateAdminAnnouncement(announcementId: string, payload: UpdateAdminAnnouncementPayload) {
  const body: ApiAdminAnnouncementUpdatePayload = {
    title: payload.title,
    summary: payload.summary,
    body: payload.body,
    pinned: payload.pinned,
    status: payload.status,
  };
  return apiFetch<ApiAdminAnnouncementUpdateResponse>(`/admin/announcements/${announcementId}`, { method: 'PATCH', body });
}

/** `DELETE /admin/announcements/{announcement}` — a real, hard delete (no archive step, no in-use guard — see `AnnouncementController::destroy()`'s own comment). */
export function deleteAdminAnnouncement(announcementId: string) {
  return apiFetch<ApiAdminAnnouncementDeleteResponse>(`/admin/announcements/${announcementId}`, { method: 'DELETE' });
}

/* -------------------------------------------------------------------- */
/* FAQs                                                                  */
/* -------------------------------------------------------------------- */

/** `GET /admin/faqs` — flat, unpaginated; includes unpublished entries the public support page hides. */
export function fetchAdminFaqs() {
  return apiFetch<ApiAdminFaqListResponse>('/admin/faqs');
}

export type UpsertAdminFaqPayload = {
  question?: string;
  answer?: string;
  category?: string;
  sortOrder?: number;
  isPublished?: boolean;
};

function toAdminFaqUpsertBody(payload: UpsertAdminFaqPayload): ApiAdminFaqUpsertPayload {
  return {
    question: payload.question,
    answer: payload.answer,
    category: payload.category,
    sort_order: payload.sortOrder,
    is_published: payload.isPublished,
  };
}

/** `POST /admin/faqs` — 201; `question`/`answer` required, everything else optional (`category` defaults to `"general"` server-side). */
export function createAdminFaq(payload: UpsertAdminFaqPayload) {
  return apiFetch<ApiAdminFaqCreateResponse>('/admin/faqs', { method: 'POST', body: toAdminFaqUpsertBody(payload) });
}

/** `PATCH /admin/faqs/{faq}` — every field `sometimes`. */
export function updateAdminFaq(faqId: string, payload: UpsertAdminFaqPayload) {
  return apiFetch<ApiAdminFaqUpdateResponse>(`/admin/faqs/${faqId}`, { method: 'PATCH', body: toAdminFaqUpsertBody(payload) });
}

/** `DELETE /admin/faqs/{faq}` — plain hard delete, no in-use guard at all (unlike Categories' `category_in_use` 409) — the UI must not invent one. */
export function deleteAdminFaq(faqId: string) {
  return apiFetch<ApiAdminFaqDeleteResponse>(`/admin/faqs/${faqId}`, { method: 'DELETE' });
}

/* -------------------------------------------------------------------- */
/* Audit Log                                                             */
/* -------------------------------------------------------------------- */

export type FetchAdminAuditLogParams = {
  search?: string;
  actionGroup?: ApiAdminAuditActionGroup | '';
  page?: number;
};

/**
 * `GET /admin/audit-logs` (`Admin\AuditLogController::index()`) — read-only,
 * searchable (`?search=`), action-group-filterable (`?action_group=`, one of
 * the controller's own `ACTION_GROUPS` keys), paginated. `?actor_type=`/
 * `?from=`/`?to=` also exist server-side but have no filter UI here yet.
 */
export function fetchAdminAuditLog(params: FetchAdminAuditLogParams = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.actionGroup) query.set('action_group', params.actionGroup);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiAdminAuditLogListResponse>(`/admin/audit-logs${suffix}`);
}

/* -------------------------------------------------------------------- */
/* Reports                                                               */
/*                                                                       */
/* Read-only; no filter UI for this first pass — each endpoint's own     */
/* server-side default window (6 months / 30 days) is enough, matching   */
/* this app's established judgment not to build a filter UI until it's   */
/* actually requested.                                                   */
/* -------------------------------------------------------------------- */

/** `GET /admin/reports/academic` (`Admin\ReportController::academic()`) — flat, unpaginated, one row per batch. */
export function fetchAdminAcademicReport() {
  return apiFetch<ApiAdminAcademicReportResponse>('/admin/reports/academic');
}

/** `GET /admin/reports/enrollments` — defaults to the last 6 months, oldest-to-newest. */
export function fetchAdminEnrollmentReport() {
  return apiFetch<ApiAdminEnrollmentReportResponse>('/admin/reports/enrollments');
}

/** `GET /admin/reports/finance` — defaults to the last 30 days, already most-recent-first server-side. */
export function fetchAdminFinanceReport() {
  return apiFetch<ApiAdminFinanceReportResponse>('/admin/reports/finance');
}
