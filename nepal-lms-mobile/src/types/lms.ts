/**
 * Domain types — what `lib/data/adapters.ts` maps `Api*` wire shapes into.
 * Screens and components only ever import from here, never an `Api*` type
 * directly (see CODING-STANDARDS.md's naming conventions).
 *
 * Only the types the foundation layer (auth + one demo query) actually
 * needs are filled in below. Add one block per API area as the next phase
 * wires real screens — mirror the shape in API-CONTRACT.md, camelCase the
 * fields, and resolve any `[relative URL]`-flagged field through
 * `resolveAssetUrl()` inside the adapter, never in a screen.
 */

export type RequiredAction = 'two_factor_challenge' | 'change_password' | 'verify_email' | null;

export type AuthUser = {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  studentCode: string | null;
  avatarUrl: string | undefined;
  status: string;
};

export type AuthSessionInfo = {
  user: AuthUser;
  roles: string[];
  permissions: string[];
  requiredAction: RequiredAction;
  portalHome: string;
};

/* -------------------------------------------------------------------- */
/* Courses                                                               */
/* -------------------------------------------------------------------- */

export type EnrollmentStatus = 'active' | 'expired' | 'cancelled' | 'pending';

export type CourseSummary = {
  id: string;
  slug: string;
  title: string;
  shortTitle: string | null;
  thumbnailUrl: string | undefined;
};

export type BatchSummary = {
  id: string;
  title: string;
  status: string;
  scheduleSummary: string | null;
  accessUntil: string | null;
  teacherNames: string[];
};

export type EnrollmentProgress = {
  attendancePercent: number;
  recordingPercent: number;
  testPercent: number;
  syllabusPercent: number;
  overallPercent: number;
};

export type EnrollmentSummary = {
  id: string;
  status: EnrollmentStatus;
  course: CourseSummary;
  batch: BatchSummary;
  accessEndAt: string | null;
  progress: EnrollmentProgress;
  nextAction: string | null;
};

export type ClassSessionStatus = 'scheduled' | 'live' | 'completed' | 'rescheduled' | 'cancelled';

export type ClassSession = {
  id: string;
  enrollmentId: string | null;
  topic: string;
  courseTitle: string | null;
  batchTitle: string | null;
  teacherName: string | null;
  status: ClassSessionStatus;
  startsAt: string;
  endsAt: string;
  joinAvailable: boolean;
  actionReason: string | null;
};

export type ClassJoinDestination = {
  url: string;
  expiresAt: string;
  passcode: string | null;
  note: string | null;
};

export type RecordingState = 'processing' | 'available';

export type Recording = {
  id: string;
  enrollmentId: string | null;
  courseTitle: string | null;
  batchTitle: string | null;
  title: string;
  moduleTitle: string | null;
  recordedAt: string | null;
  releasedAt: string | null;
  teacherName: string | null;
  durationSeconds: number | null;
  progressPercent: number;
  state: RecordingState;
  thumbnailUrl: string | undefined;
  youtubeVideoId: string | null;
};

export type ResourceFile = {
  id: string;
  enrollmentId: string | null;
  courseTitle: string | null;
  title: string;
  moduleTitle: string | null;
  fileType: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  releasedAt: string | null;
  downloadUrl: string | undefined;
};

export type SyllabusLessonState = 'Completed' | 'Available';

export type SyllabusLesson = {
  id: string;
  title: string;
  type: string | null;
  state: SyllabusLessonState;
  order: number;
};

export type SyllabusModule = {
  id: string;
  title: string;
  order: number;
  progressPercent: number;
  lessons: SyllabusLesson[];
};

export type TestStatus = 'open' | 'scheduled' | 'closed' | 'result_released';

export type TestSummary = {
  id: string;
  enrollmentId: string | null;
  courseTitle: string | null;
  title: string;
  status: TestStatus;
  opensAt: string | null;
  closesAt: string | null;
  durationMinutes: number;
  totalMarks: number;
  score: number | null;
  attemptsUsed: number;
  attemptsAllowed: number;
};

export type Announcement = {
  id: string;
  title: string;
  summary: string | null;
  body: string | null;
  courseTitle: string | null;
  publishedAt: string | null;
  pinned: boolean;
  read: boolean;
  href: string | null;
};

/* -------------------------------------------------------------------- */
/* Dashboard                                                             */
/* -------------------------------------------------------------------- */

export type Dashboard = {
  nextClass: ClassSession | null;
  activeCourses: EnrollmentSummary[];
  upcomingTests: TestSummary[];
  announcements: Announcement[];
  continueRecording: Recording | null;
  paymentReviewCount: number;
};

/* -------------------------------------------------------------------- */
/* Catalogue                                                             */
/* -------------------------------------------------------------------- */

export type CatalogueBatch = {
  id: string;
  title: string;
  status: string;
  startAt: string | null;
  accessUntil: string | null;
  scheduleSummary: string | null;
  priceNpr: number;
  capacity: number | null;
  teacherNames: string[];
};

export type CatalogueCourse = {
  id: string;
  slug: string;
  title: string;
  shortTitle: string | null;
  shortDescription: string | null;
  description: string | null;
  category: { id: string; name: string } | null;
  thumbnailUrl: string | undefined;
  accessType: 'free' | 'paid';
  startingPriceNpr: number;
  originalPriceNpr: number | null;
  published: boolean;
  features: string[];
  modulesCount: number | null;
  lessonsCount: number | null;
  batches: CatalogueBatch[];
  teacher: { id: string; name: string; slug: string } | null;
};

/* -------------------------------------------------------------------- */
/* Payments                                                              */
/* -------------------------------------------------------------------- */

export type PaymentStatus = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'refunded' | 'cancelled';

export type Payment = {
  id: string;
  status: PaymentStatus;
  expectedAmountNpr: number;
  submittedAmountNpr: number | null;
  paymentMethod: string | null;
  transactionReference: string | null;
  submittedAt: string | null;
  rejectionReason: string | null;
  proofPreviewAvailable: boolean;
  courseTitle: string | null;
  batchTitle: string | null;
  receiptId: string | null;
};

/* -------------------------------------------------------------------- */
/* Receipts                                                              */
/* -------------------------------------------------------------------- */

export type Receipt = {
  id: string;
  paymentId: string;
  issuedAt: string;
  studentName: string;
  studentCode: string | null;
  paymentReference: string | null;
  paymentMethod: string | null;
  courseTitle: string | null;
  batchTitle: string | null;
  amountNpr: number;
};

/* -------------------------------------------------------------------- */
/* Profile / Security                                                    */
/* -------------------------------------------------------------------- */

export type AccountSession = {
  id: string;
  device: string | null;
  browser: string | null;
  platform: string | null;
  location: string | null;
  lastActiveAt: string;
  current: boolean;
};

export type AccountProfile = {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  identityCode: string | null;
  avatarUrl: string | undefined;
  twoFactorEnabled: boolean;
  twoFactorRequired: boolean;
  sessions: AccountSession[];
};

/* -------------------------------------------------------------------- */
/* Support                                                               */
/* -------------------------------------------------------------------- */

export type SupportCourse = {
  id: string;
  title: string;
};

export type SupportContact = {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  hours: string | null;
};

export type SupportFaq = {
  id: string;
  question: string;
  answer: string;
};

export type SupportTicketStatus = 'open' | 'pending' | 'resolved' | 'closed';

export type SupportTicket = {
  id: string;
  reference: string;
  subject: string;
  status: SupportTicketStatus;
  createdAt: string;
  resolvedAt: string | null;
  replyCount: number;
  updatedAt: string;
};

export type SupportOverview = {
  courses: SupportCourse[];
  contact: SupportContact;
  faqs: SupportFaq[];
  tickets: SupportTicket[];
};

/* -------------------------------------------------------------------- */
/* Teacher portal                                                        */
/* -------------------------------------------------------------------- */

/**
 * One class session as the teacher portal shapes it (`ResolvesTeacherScope::sessionPayload`
 * on the backend) — a different, richer shape than the student-facing
 * `ClassSession` above (that one has `joinAvailable`/`actionReason`; this
 * one has the teacher's own start/attendance permissions), so it gets its
 * own type rather than reusing `ClassSession`. `status` reuses
 * `ClassSessionStatus` since the underlying enum is the same one.
 */
export type TeacherClassSession = {
  id: string;
  title: string;
  courseTitle: string;
  batchTitle: string;
  teacherName: string | null;
  startsAt: string;
  endsAt: string;
  status: ClassSessionStatus;
  studentsCount: number;
  instructions: string | null;
  attendanceState: 'finalized' | 'pending';
  startAvailable: boolean;
  canStart: boolean;
  canFinalizeAttendance: boolean;
  canReopenAttendance: boolean;
};

export type TeacherBatchSummary = {
  id: string;
  courseTitle: string;
  batchTitle: string;
  studentsCount: number;
  scheduleSummary: string;
  syllabusProgressPercent: number;
  nextClassAt: string | null;
  nextClassLabel: string | null;
  status: string;
};

export type TeacherFollowUpType = 'attendance' | 'recording' | 'test';

/** A concrete outstanding task ("Finalize attendance", "Release recording", "Publish test") — `DashboardController::followUps()` on the backend. */
export type TeacherFollowUp = {
  id: string;
  title: string;
  detail: string;
  href: string;
  type: TeacherFollowUpType;
};

export type TeacherDashboardMetrics = {
  assignedBatches: number;
  ongoingBatches: number;
  upcomingBatches: number;
  classesToday: number;
  attendanceActions: number;
  activeStudents: number;
};

export type TeacherDashboard = {
  nextSession: TeacherClassSession | null;
  metrics: TeacherDashboardMetrics;
  todaySessions: TeacherClassSession[];
  followUps: TeacherFollowUp[];
  batches: TeacherBatchSummary[];
};

/* -------------------------------------------------------------------- */
/* Teacher portal — Batches/Classes/Attendance                          */
/* -------------------------------------------------------------------- */

export type TeacherBatchStudent = {
  id: string;
  studentCode: string | null;
  name: string;
  mobile: string | null;
  email: string | null;
  status: string;
  joinedAt: string | null;
};

export type TeacherBatchCounts = {
  classes: number;
  attendancePercent: number;
  recordings: number;
  tests: number;
  resources: number;
  announcements: number;
};

export type TeacherBatchDetail = {
  batch: TeacherBatchSummary;
  students: TeacherBatchStudent[];
  counts: TeacherBatchCounts;
};

/**
 * `Teacher\RecordingController::index()` row — the same underlying
 * `Recording` a student sees, plus `isPublicWarning`, a teacher-only signal
 * (an accidentally-public YouTube video) never sent to students. No
 * `progressPercent`/`enrollmentId` here — those are student-watch-state
 * fields that mean nothing from the teacher's side.
 */
export type TeacherRecording = {
  id: string;
  courseTitle: string | null;
  batchTitle: string | null;
  title: string;
  moduleTitle: string | null;
  recordedAt: string | null;
  releasedAt: string | null;
  durationSeconds: number | null;
  state: RecordingState;
  syncMessage: string | null;
  thumbnailUrl: string | undefined;
  isPublicWarning: boolean;
};

/**
 * `Teacher\ResourceController::index()` row — the same underlying resource
 * file a student can download, plus teacher-only staging/visibility fields
 * (`released`/`downloadCount`/`isPublic`) the student-facing `ResourceFile`
 * above never carries.
 */
export type TeacherResourceFile = {
  id: string;
  courseTitle: string | null;
  title: string;
  moduleTitle: string | null;
  fileType: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  releasedAt: string | null;
  released: boolean;
  downloadCount: number;
  isPublic: boolean;
};

/**
 * `Teacher\TestController::forBatch()` row (`summary()` shape) — a leaner
 * view than the student-facing `TestSummary` above (no `totalMarks`/`score`/
 * `attemptsUsed`), plus `submissionsCount`.
 */
export type TeacherTestSummary = {
  id: string;
  title: string;
  opensAt: string | null;
  closesAt: string | null;
  durationMinutes: number;
  submissionsCount: number;
  attemptsAllowed: number;
  status: TestStatus;
};

/** `ClassSessionController::show()` — the base `TeacherClassSession` plus the Zoom sync/manual-fallback fields only the detail screen shows. */
export type TeacherClassSessionDetail = TeacherClassSession & {
  zoomMeetingId: string | null;
  zoomSyncStatus: string | null;
  zoomSyncMessage: string | null;
  zoomSyncedAt: string | null;
  fallbackActive: boolean;
  fallbackNote: string | null;
};

export type TeacherClassFrequency = 'daily' | 'weekly';

/** The five `App\Enums\AttendanceStatus` values. */
export type AttendanceStatusValue = 'present' | 'absent' | 'late' | 'excused' | 'review';

export type TeacherAttendanceSessionRow = {
  id: string;
  title: string;
  batchTitle: string;
  startsAt: string;
  studentsCount: number;
  status: 'finalized' | 'pending';
};

export type TeacherAttendanceMetrics = {
  awaiting: number;
  finalizedThisWeek: number;
  assignedStudents: number;
};

export type TeacherAttendanceOverview = {
  sessions: TeacherAttendanceSessionRow[];
  metrics: TeacherAttendanceMetrics;
};

export type TeacherAttendanceMatchConfidence = 'none' | 'low' | 'high';

export type TeacherAttendanceParticipant = {
  studentId: string;
  studentName: string;
  participantName: string | null;
  durationSeconds: number | null;
  matchConfidence: TeacherAttendanceMatchConfidence;
  attendanceStatus: AttendanceStatusValue;
  overrideReason: string | null;
};

export type TeacherAttendanceSummary = {
  enrolled: number;
  matched: number;
  unmatched: number;
  needsReview: number;
  finalized: boolean;
};

export type TeacherAttendanceDetail = {
  session: TeacherClassSession;
  summary: TeacherAttendanceSummary;
  participants: TeacherAttendanceParticipant[];
};

/* -------------------------------------------------------------------- */
/* Staff portal — Students                                              */
/* -------------------------------------------------------------------- */

/** `App\Enums\UserStatus` values. */
export type StaffStudentStatus = 'active' | 'suspended' | 'pending';

/** `Staff\StudentController::payload()`. */
export type StaffStudent = {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  studentCode: string | null;
  status: StaffStudentStatus;
  currentCourseTitle: string | null;
  joinedAt: string | null;
};

export type StaffPasswordSetupMethod = 'link' | 'temporary';

/**
 * `POST /staff/students` response. `temporaryPassword` is present only when
 * `passwordSetupMethod: 'temporary'` was chosen — the backend never stores
 * or re-serves it, so this is the one and only chance to show it.
 */
export type StaffStudentCreateResult = {
  id: string;
  studentCode: string | null;
  temporaryPassword: string | null;
};

export type StaffSupportActionType = 'password-reset' | 'contact-correction' | 'revoke-sessions';

/** `outcome` is a free-form machine string from the backend (`reset_link_sent`, `no_email_on_file`, `sessions_revoked`, `recorded_for_review`) — surfaced via a lookup table, not parsed. */
export type StaffSupportActionResult = {
  id: string;
  outcome: string;
};

/* -------------------------------------------------------------------- */
/* Staff portal — Enrollments                                           */
/* -------------------------------------------------------------------- */

/**
 * `App\Enums\EnrollmentStatus` — a superset of the student-facing
 * `EnrollmentStatus` above (which is missing `paused`); kept as its own
 * type rather than widening that one, per the "only add, never restructure"
 * rule for existing Student/Teacher entries.
 */
export type StaffEnrollmentStatus = 'pending' | 'active' | 'paused' | 'expired' | 'cancelled';

/** `Staff\EnrollmentController::payload()` — the list row shape. */
export type StaffEnrollmentSummary = {
  id: string;
  studentName: string;
  courseTitle: string;
  batchTitle: string;
  accessEndAt: string | null;
  status: StaffEnrollmentStatus;
};

/** `Staff\EnrollmentController::detailPayload()`. */
export type StaffEnrollmentDetail = {
  id: string;
  studentId: string | null;
  studentName: string;
  studentCode: string | null;
  studentMobile: string | null;
  studentEmail: string | null;
  courseId: string | null;
  courseTitle: string;
  batchId: string | null;
  batchTitle: string;
  status: StaffEnrollmentStatus;
  source: string | null;
  accessStartAt: string | null;
  accessEndAt: string | null;
  activatedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  hasPayment: boolean;
  attendancePercent: number | null;
  recordingPercent: number | null;
  testPercent: number | null;
  overallPercent: number | null;
  createdAt: string | null;
};

/* -------------------------------------------------------------------- */
/* Staff portal — Payment submissions (the enroll flow)                 */
/* -------------------------------------------------------------------- */

/** `PaymentSubmissionController::riskLabel()` — pre-labeled by the backend, never re-derived client-side. */
export type StaffPaymentRiskLabel = 'Normal' | 'Duplicate evidence' | 'Short payment' | 'Full waiver' | 'Overpayment' | 'Flagged';

/** `Staff\PaymentSubmissionController::payload()` — reuses the shared `PaymentStatus` union since it's the same `App\Enums\PaymentStatus` backing the student-facing `Payment` type above. */
export type StaffPaymentSubmission = {
  id: string;
  studentName: string | null;
  status: PaymentStatus;
  expectedAmountNpr: number;
  submittedAmountNpr: number;
  paymentMethod: string;
  transactionReference: string | null;
  submittedAt: string | null;
  rejectionReason: string | null;
  proofPreviewAvailable: boolean;
  courseTitle: string | null;
  batchTitle: string | null;
  riskLabel: StaffPaymentRiskLabel;
};

export type StaffPaymentMethod = {
  id: string;
  name: string;
  instructions: string | null;
};

/* -------------------------------------------------------------------- */
/* Staff portal — Courses/batches (enroll flow pickers)                 */
/* -------------------------------------------------------------------- */

/** `BatchResource`, as seen through `Staff\CourseController` — includes `price_npr`, absent from the student-facing `BatchSummary` above. */
export type StaffPickerBatch = {
  id: string;
  title: string;
  status: string;
  startAt: string | null;
  scheduleSummary: string | null;
  priceNpr: number;
  capacity: number | null;
};

/** `Staff\CourseController::index()` row — `CourseSummaryResource` plus the officer-facing counts/owner fields. */
export type StaffCourseListItem = {
  id: string;
  slug: string;
  title: string;
  shortTitle: string | null;
  thumbnailUrl: string | undefined;
  accessType: 'free' | 'paid';
  startingPriceNpr: number;
  published: boolean;
  batchesCount: number;
  enrollmentsCount: number;
};

/** `Staff\CourseController::show()` — the summary plus the full batch list the enroll flow's batch picker needs. */
export type StaffCourseDetail = StaffCourseListItem & {
  batches: StaffPickerBatch[];
};

/* -------------------------------------------------------------------- */
/* Staff portal — Dashboard (composed client-side, no dedicated endpoint) */
/* -------------------------------------------------------------------- */

/**
 * There is no `Staff\DashboardController` on the backend — this is composed
 * on the client from `GET /staff/students` (first page, for the metric and
 * recent list) and `GET /staff/payment-submissions` (first page, for the
 * "captured payments" list), the same two real endpoints the screen's own
 * hooks call directly. Nothing here is a distinct API shape of its own.
 */
export type StaffDashboard = {
  totalStudents: number;
  recentStudents: StaffStudent[];
  recentPaymentSubmissions: StaffPaymentSubmission[];
};

/* -------------------------------------------------------------------- */
/* Staff portal — Accounting (payment review)                           */
/*                                                                       */
/* `Accounting\PaymentController` — the accountant's decision queue,     */
/* `payments.view`/`payments.review`-gated, distinct from the staff     */
/* payment-capture area above despite living under the same `role:staff`*/
/* route gate. Named `Accounting*` (not `Payment*`) so it never collides */
/* with the student-facing `Payment` type above — the shapes genuinely  */
/* differ (student summary object, duplicate_check, proof metadata).    */
/* -------------------------------------------------------------------- */

/** `SharesPaymentPayload::queuePayload()` — `index()` row shape. Reuses `StaffPaymentRiskLabel` since the backend maps `risk_label` identically in both places. */
export type AccountingPaymentQueueItem = {
  id: string;
  studentName: string;
  status: PaymentStatus;
  expectedAmountNpr: number;
  submittedAmountNpr: number;
  paymentMethod: string;
  transactionReference: string | null;
  submittedAt: string | null;
  rejectionReason: string | null;
  proofPreviewAvailable: boolean;
  courseTitle: string | null;
  batchTitle: string | null;
  riskLabel: StaffPaymentRiskLabel;
};

/** `PaymentController::duplicateCheck()` — `duplicate` (same evidence file reused) outranks `warning` (same reference, or amount mismatch), which outranks `clear`. */
export type AccountingDuplicateCheckState = 'duplicate' | 'warning' | 'clear';

export type AccountingDuplicateCheck = {
  state: AccountingDuplicateCheckState;
  message: string;
};

/** `Accounting\PaymentController::show()` — everything the accountant needs to decide, on one screen. */
export type AccountingPaymentDetail = {
  id: string;
  status: PaymentStatus;
  submittedAt: string;
  submittedByName: string | null;
  student: {
    id: string;
    studentCode: string | null;
    name: string;
    mobile: string | null;
  };
  courseTitle: string;
  batchTitle: string;
  expectedAmountNpr: number;
  submittedAmountNpr: number;
  paymentMethod: string;
  transactionReference: string | null;
  paidAt: string | null;
  existingEnrollmentLabel: string;
  proof: {
    originalName: string | null;
    mimeType: string | null;
    sizeLabel: string | null;
    available: boolean;
  };
  duplicateCheck: AccountingDuplicateCheck;
};

/** `POST /accounting/payments/{payment}/decision` — `reason` required unless approving (enforced by the backend; the form mirrors it). */
export type AccountingPaymentDecision = 'approve' | 'reject' | 'flag';

/** The backend's own `message` — always shown verbatim, never re-derived client-side. */
export type AccountingPaymentDecisionResult = {
  status: PaymentStatus;
  message: string;
};

/* -------------------------------------------------------------------- */
/* Accounting portal — Adjustments & Refunds                            */
/*                                                                       */
/* Money corrections against an already-`approved` payment. Nothing here*/
/* edits the original `AccountingPaymentDetail` — each correction is its*/
/* own new, auditable ledger row referencing `paymentId`.               */
/* -------------------------------------------------------------------- */

export type AccountingAdjustmentType = 'discount' | 'waiver' | 'penalty' | 'correction';

/** `LedgerController::adjustments()` row. `amountNpr` is signed — negative for discount/waiver (a credit), positive for penalty/correction (a debit). */
export type AccountingAdjustmentItem = {
  id: string;
  paymentId: string;
  studentName: string;
  type: AccountingAdjustmentType;
  amountNpr: number;
  reason: string;
  createdAt: string;
  status: 'recorded';
};

/**
 * Backend quirk (confirmed against `LedgerController::adjustments()`): these
 * three numbers are actually computed from `Refund`, not `LedgerAdjustment`,
 * even on this endpoint. Shown as-is on the Adjustments screen rather than
 * relabeled or hidden.
 */
export type AccountingAdjustmentMetrics = {
  pending: number;
  completedMonth: number;
  refundedMonthNpr: number;
};

export type AccountingAdjustmentList = {
  items: AccountingAdjustmentItem[];
  metrics: AccountingAdjustmentMetrics;
};

export type AccountingRefundStatus = 'requested' | 'processed';

/** `LedgerController::refunds()` row. */
export type AccountingRefundItem = {
  id: string;
  paymentId: string;
  studentName: string;
  amountNpr: number;
  reason: string;
  requestedAt: string;
  status: AccountingRefundStatus;
};

/** `exceptions` — refunds requested 7+ days ago and still not processed. */
export type AccountingRefundMetrics = {
  pending: number;
  completedMonth: number;
  completedAmountNpr: number;
  exceptions: number;
};

export type AccountingRefundList = {
  items: AccountingRefundItem[];
  metrics: AccountingRefundMetrics;
};

/* -------------------------------------------------------------------- */
/* Accounting portal — Receipts                                         */
/*                                                                       */
/* `LedgerController::receipts()` — an institution-wide, read-only list */
/* of every issued receipt, `receipts.view`-gated. Not to be confused   */
/* with the student portal's own "my receipts" feature (a different     */
/* screen backed by a different, student-scoped endpoint) — this one    */
/* lists receipts across every student. Non-paginated, capped server-   */
/* side at 100, same `{ items, metrics }` single-shot shape as          */
/* Adjustments/Refunds above.                                           */
/* -------------------------------------------------------------------- */

/** `LedgerController::receipts()` row. */
export type AccountingReceiptItem = {
  id: string;
  paymentId: string;
  studentName: string;
  courseTitle: string;
  amountNpr: number;
  issuedAt: string;
  status: 'issued';
};

export type AccountingReceiptMetrics = {
  today: number;
  month: number;
  adjusted: number;
};

export type AccountingReceiptList = {
  items: AccountingReceiptItem[];
  metrics: AccountingReceiptMetrics;
};

/* -------------------------------------------------------------------- */
/* Staff portal — Support inbox                                         */
/*                                                                       */
/* `Api/V1/Support/TicketController.php` — the staff side of the same    */
/* `support_tickets` table the STUDENT portal's `Support*`/`SupportTicket`*/
/* types above already model (that one is a student's own narrow        */
/* ticket-creation/status view, `Student\SupportController`). Deliberately*/
/* named `SupportInbox*` (not `Support*`) so it never collides with      */
/* those — the shapes genuinely differ: this one carries `priority`,     */
/* `assigneeName`, `canManage`, internal notes, and a full `messages[]`  */
/* thread the student-facing type has no equivalent of.                 */
/* -------------------------------------------------------------------- */

export type SupportInboxTicketStatus = 'open' | 'pending' | 'resolved' | 'closed';
export type SupportInboxTicketPriority = 'low' | 'normal' | 'high';

/** `TicketController::summary()` — the list row shape, reused verbatim atop the detail payload. */
export type SupportInboxTicketSummary = {
  id: string;
  reference: string;
  subject: string;
  category: string | null;
  status: SupportInboxTicketStatus;
  priority: SupportInboxTicketPriority;
  studentName: string;
  courseTitle: string | null;
  assigneeName: string | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
};

/**
 * `TicketController::index()` metrics. `waitingOver2Days` is the backend's
 * own "anything open/pending untouched for 2+ days" definition — surfaced
 * with a warning tone since these are specifically the neglected ones, not
 * just a restatement of `open`.
 */
export type SupportInboxMetrics = {
  open: number;
  pending: number;
  resolvedMonth: number;
  waitingOver2Days: number;
};

export type SupportInboxTicketList = {
  items: SupportInboxTicketSummary[];
  metrics: SupportInboxMetrics;
};

/** `TicketController::detail()`'s `messages[]` row. Internal notes a non-manager can't see are already filtered out server-side — nothing here needs to re-filter. */
export type SupportInboxMessage = {
  id: string;
  body: string;
  isInternal: boolean;
  authorName: string;
  fromStudent: boolean;
  createdAt: string;
};

/**
 * `TicketController::detail()` — full thread. `canManage` gates the
 * status/priority/assignee/resolution-note controls and the internal-note
 * reply toggle client-side; when it's false those controls must be hidden
 * entirely, not just disabled.
 */
export type SupportInboxTicketDetail = SupportInboxTicketSummary & {
  message: string;
  email: string | null;
  mobile: string | null;
  resolutionNote: string | null;
  canManage: boolean;
  messages: SupportInboxMessage[];
};

/** `GET /support/assignees` — staff eligible to be assigned a ticket, `support.manage`-gated. */
export type SupportInboxAssignee = {
  id: string;
  name: string;
};

/* -------------------------------------------------------------------- */
/* Admin portal — Dashboard, Users, Categories, Courses                 */
/*                                                                       */
/* Scope is deliberately limited to these four areas — see               */
/* `lib/data/api-dtos.ts`'s matching comment for the full list of what's */
/* out of scope for this build (syllabus authoring, batch management,   */
/* and the rare permanent-delete action included).                      */
/* -------------------------------------------------------------------- */

export type AdminDashboardMetrics = {
  activeStudents: number;
  activeBatches: number;
  publishedCourses: number;
  categories: number;
  activeEnrollments: number;
  pendingPayments: number;
  collectionsMonthNpr: number;
  approvedPayments: number;
};

export type AdminServiceHealth = {
  name: string;
  healthPercent: number;
  status: string;
};

export type AdminAuditEntry = {
  id: string;
  actorLabel: string;
  action: string;
  targetLabel: string;
  occurredAt: string;
  reason: string | null;
};

export type AdminReadiness = {
  brand: number;
  launchData: number;
  policies: number;
  technical: number;
};

export type AdminAttentionTone = 'amber' | 'blue' | 'red' | 'violet';

/** `AdminAttentionService::items()` — the same feed the old web app's notification bell used. */
export type AdminAttentionItem = {
  id: string;
  title: string;
  detail: string;
  href: string;
  tone: AdminAttentionTone;
};

export type AdminDashboard = {
  metrics: AdminDashboardMetrics;
  services: AdminServiceHealth[];
  audit: AdminAuditEntry[];
  readiness: AdminReadiness;
  attention: AdminAttentionItem[];
};

export type AdminRole = 'student' | 'teacher' | 'staff' | 'admin' | 'super_admin';
export type AdminUserStatus = 'active' | 'suspended' | 'pending';

/** `Admin\UserController::summary()` — the `index()` row shape, and the base of `show()`'s `user` object. */
export type AdminUserSummary = {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  primaryRole: AdminRole;
  status: AdminUserStatus;
  lastSeenAt: string | null;
  mfaEnabled: boolean;
};

export type AdminUserEnrollment = {
  id: string;
  courseTitle: string;
  batchTitle: string;
  accessLabel: string;
  basisLabel: string;
  status: string;
};

export type AdminUserActivityEntry = {
  id: string;
  occurredAt: string;
  action: string;
  detail: string;
};

/** `Admin\UserController::show()`. */
export type AdminUserDetail = {
  user: AdminUserSummary & { studentCode: string | null; emailVerified: boolean };
  metrics: {
    activeEnrollments: number;
    approvedPayments: number;
    learningProgressPercent: number;
    lastSignInLabel: string;
  };
  enrollments: AdminUserEnrollment[];
  activity: AdminUserActivityEntry[];
};

export type AdminUserCreateResult = {
  id: string;
  staffCode: string | null;
  /** Shown once — see `ApiAdminUserCreateResponse`'s comment. */
  temporaryPassword: string | null;
};

/** `Admin\UserController::action()` — one endpoint, five actions. */
export type AdminUserActionType = 'password-reset' | 'revoke-sessions' | 'mfa-reset' | 'suspend' | 'reactivate';

export type AdminUserActionResult = { status: string };

/** `Admin\CategoryController::index()` row — includes inactive categories, unlike the public catalogue. */
export type AdminCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  courseCount: number;
};

/** `CourseController::validated()`'s fixed feature set — chip-select, not free text. */
export type AdminCourseFeature = 'Live' | 'Recordings' | 'Tests' | 'Notes';

/**
 * `Admin\CourseController::index()`/`show()` row — see `ApiAdminCourse`'s
 * comment in `lib/data/api-dtos.ts` for why this is a distinct type from
 * the public catalogue's `CatalogueCourse` (same backend resource, but
 * this one also carries drafts and archived courses) and for the
 * `startingPriceNpr`-vs-real-`price_npr` caveat the edit form works around.
 */
export type AdminCourse = {
  id: string;
  slug: string;
  code: string | null;
  title: string;
  shortTitle: string | null;
  shortDescription: string | null;
  description: string | null;
  category: { id: string; name: string } | null;
  thumbnailUrl: string | undefined;
  accessType: 'free' | 'paid';
  startingPriceNpr: number;
  originalPriceNpr: number | null;
  published: boolean;
  features: AdminCourseFeature[];
  availableBatches: number;
};

export type AdminCourseCreateResult = { id: string; slug: string };
export type AdminCourseUpdateResult = { id: string; slug: string };

/** `App\Enums\BatchStatus::values()`. */
export type AdminBatchStatus = 'draft' | 'open' | 'ongoing' | 'completed' | 'closed' | 'cancelled';

/**
 * `Admin\BatchController::payload()` — the shape both `index()` and
 * `show()` return. `code` is deliberately absent: `payload()` never
 * includes it (unlike `AdminCourse`'s `code`), so the batch form only ever
 * shows a Code field on create, never prefilled on edit — see
 * `admin-batch-form.tsx`'s header comment.
 *
 * `startDate`/`endDate`/`accessUntilDate` are the plain `YYYY-MM-DD`
 * values the edit form's date fields use directly; `startAt`/`endAt` are
 * the same start/end as full ISO datetimes, kept for list/detail display.
 */
export type AdminBatch = {
  id: string;
  title: string;
  courseTitle: string;
  teacherName: string | null;
  teacherNames: string[];
  scheduleSummary: string | null;
  studentsCount: number;
  capacity: number;
  startAt: string | null;
  endAt: string | null;
  status: AdminBatchStatus;
  courseId: string;
  teacherIds: string[];
  startDate: string | null;
  endDate: string | null;
  accessUntilDate: string | null;
  priceNpr: number;
};

export type AdminBatchCreateResult = { id: string };
export type AdminBatchUpdateResult = { id: string };

/**
 * `Admin\TeacherController::index()` row, as used by the batch form's
 * teacher picker only (not a full faculty-directory screen). `id` here is
 * always the real `users.id` — mapped from the API's `user_id`, never its
 * `id` (which is the `teacher_profile` id when a profile exists). See
 * `ApiAdminTeacher`'s comment in `api-dtos.ts`.
 */
export type AdminTeacher = {
  id: string;
  name: string;
};

/* -------------------------------------------------------------------- */
/* Admin portal — Announcements                                         */
/*                                                                       */
/* Distinct names from `Announcement`/`ApiAnnouncement` (the Teacher/    */
/* Student announcements feed, read/body-focused) — this is the admin    */
/* composer's own history-list row, pre-labeled by the backend           */
/* (`audience_label`/`channel_label`/`scheduled_label`), verified        */
/* directly against `Admin\AnnouncementController`.                     */
/* -------------------------------------------------------------------- */

/** `App\Enums\AnnouncementAudience::values()`. */
export type AdminAnnouncementAudience = 'all' | 'course' | 'batch' | 'role';

export type AdminAnnouncementChannel = 'portal' | 'email' | 'sms' | 'whatsapp';

/** `App\Enums\AnnouncementStatus::values()` — `store()` only ever sets `draft`/`scheduled`/`published` itself; `archived` exists in the enum but nothing here writes it. */
export type AdminAnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'archived';

/** `Admin\AnnouncementController::index()` row. */
export type AdminAnnouncement = {
  id: string;
  title: string;
  audienceLabel: string;
  authorName: string;
  channelLabel: string;
  scheduledLabel: string;
  status: AdminAnnouncementStatus;
};

export type AdminAnnouncementMetrics = {
  publishedMonth: number;
  scheduled: number;
  nextScheduledLabel: string;
  deliveryRatePercent: number;
};

export type AdminAnnouncementList = {
  items: AdminAnnouncement[];
  metrics: AdminAnnouncementMetrics;
};

export type AdminAnnouncementCreateResult = { id: string; status: AdminAnnouncementStatus };

/* -------------------------------------------------------------------- */
/* Admin portal — FAQs                                                  */
/* -------------------------------------------------------------------- */

/** `Admin\FaqController::index()` row — flat, unpaginated; includes unpublished entries the public support page hides. Distinct from `SupportFaq`/`ApiSupportFaq` (the public, published-only shape). */
export type AdminFaq = {
  id: string;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  isPublished: boolean;
};

/* -------------------------------------------------------------------- */
/* Admin portal — Audit Log                                             */
/* -------------------------------------------------------------------- */

/** `Admin\AuditLogController::ACTION_GROUPS`' exact four keys. */
export type AdminAuditActionGroup = 'identity_access' | 'payments' | 'learning_operations' | 'settings';

/**
 * `Admin\AuditLogController::index()` row — the full audit trail entry,
 * distinct from `AdminAuditEntry` (the dashboard's own trimmed "recent
 * activity" feed entry, a different backend field set entirely).
 */
export type AdminAuditLogEntry = {
  id: string;
  actorLabel: string;
  action: string;
  targetLabel: string;
  occurredAt: string;
  reason: string | null;
};
