# API contract — Student portal + shared Auth/Account

This is the exact backend surface the rebuild must keep hitting, unchanged.
**The backend (`nepal-lms-api`) is not being modified** — every shape below
was verified directly against the actual Laravel controllers/routes as they
exist today (`routes/api.php`, `app/Http/Controllers/Api/V1/**`,
`app/Support/ApiResponse.php`, `app/Support/ApiExceptionRenderer.php`), not
copied from the old mobile app's docs, which can drift from code. Where the
old app's own `docs/` disagreed with the actual controller, the controller
wins — noted inline where that happened.

Scope: every endpoint the Student portal currently uses, plus the shared
Auth and Account endpoints every portal uses (since Student is the pilot
portal for the rebuild). Teacher/Staff/Admin-only endpoints are out of scope
for this document — see the old app's `docs/ROADMAP.md` if those are needed
later; the same verification method (read the actual controller, don't trust
the doc) applies to them too.

## Base URL and headers

- Base URL: `EXPO_PUBLIC_API_BASE_URL` (e.g. `http://192.168.1.20:8000` for
  device testing against a LAN dev server; a real API origin in production).
- Every request: `Accept: application/json`. JSON bodies also send
  `Content-Type: application/json`; multipart bodies (file uploads) omit it
  so `fetch`/`FormData` sets its own boundary.
- Authenticated requests: `Authorization: Bearer <token>` — the Sanctum
  personal access token from `/auth/mobile-login`. Every route in this
  document requires this header **except** the ones explicitly marked
  "No auth" below.

## The media-URL-prefixing gotcha (read this before rendering any image/link)

Every media/file URL the backend returns — course thumbnails, avatars,
signed recording playback, signed resource downloads, signed receipt PDFs,
signed payment-proof links — is **origin-relative** (e.g. `/storage/x.jpg`,
`/media/abc?signature=...`). This is correct for the web app, which is
proxied through Next.js on the browser's own origin, but a mobile app has no
proxy and no "current origin" to resolve a relative path against. **Every
place a URL like this is rendered or opened must prefix it with
`API_BASE_URL` first** (already-absolute URLs, e.g. an external CDN link,
pass through unchanged). This is not optional cleanup — a relative path
handed straight to `<Image source={{ uri }} />` or `Linking.openURL()`
simply fails to load with no useful error. Endpoints that return one of
these paths are marked **[relative URL]** below.

## Response envelope

Three shapes, used consistently across every endpoint (`app/Support/ApiResponse.php`
is the single place that builds these):

**Single resource:**
```json
{ "data": { /* ... */ }, "meta": { "request_id": "...", "generated_at": "..." } }
```
(`meta` is appended automatically by middleware — controllers don't build it.)

**Plain message** (a small number of endpoints — noted per-endpoint below):
```json
{ "message": "..." }
```
or with a small data payload:
```json
{ "message": "...", "data": { /* ... */ } }
```

**Paginated list:**
```json
{
  "data": [ /* ... */ ],
  "links": { "first": "...", "last": "...", "prev": "...|null", "next": "...|null" },
  "meta": { "current_page": 1, "from": 1, "last_page": 3, "path": "...", "per_page": 20, "to": 20, "total": 45 }
}
```

**Signed/short-lived "destination" response** (join a class, play a
recording, download a resource/receipt/proof) — always includes
`Cache-Control: no-store, private`:
```json
{ "data": { "url": "...", "expires_at": "2026-09-13T12:00:00+00:00", /* endpoint-specific extras */ } }
```

## Error shape

Every error — validation, auth, not-found, rate limit, domain conflict,
unhandled exception — is normalized by `App\Support\ApiExceptionRenderer`
into the same JSON shape:

```json
{
  "message": "Human-readable, safe to show directly to the user",
  "code": "validation_failed",
  "request_id": "...",
  "errors": { "field_name": ["First message for this field"] }
}
```

`errors` is present only for `422 validation_failed`. The mobile client's
`apiFetch` normalizes this (plus a network failure that never reached the
server, which becomes `status: 0`) into:

```ts
type NormalizedApiError = {
  status: number;
  code: string;
  message: string;
  requestId?: string;
  validation?: Record<string, string[]>;
  retryable: boolean;   // true when status >= 500 or status === 0
};
```

**Stable machine codes to branch on** (never branch on `message` text):

| HTTP | `code` | Meaning |
|---|---|---|
| 401 | `unauthenticated` | Token missing/expired/revoked. Client must clear the session and redirect to login — see Auth section. |
| 403 | `forbidden` | Authenticated but not authorized (a policy/permission check failed, or a `DomainException::forbidden(...)` with its own code — see specific endpoints). |
| 404 | `not_found` | Record not found, or scoped-out (e.g. another student's receipt — this is a deliberate 404, not a 403, to avoid confirming the record exists). |
| 409 | *(domain-specific, e.g. `join_window_closed`, `class_not_started`, `no_pending_setup`, `support_tickets_disabled`)* | A `DomainException::conflict(...)` — business-rule conflict, not a validation failure. `message` is always safe to show as-is. |
| 419 | `session_expired` | CSRF/session issue — web-cookie flow only, should not occur for a Bearer-token mobile request. |
| 422 | `validation_failed` | `errors` is populated; `message` is the first field error's message specifically (already the most useful single line to show). |
| 429 | `rate_limited` | Throttled — several auth/upload endpoints are throttled, see per-endpoint notes. |
| 5xx | `server_error` | `message` is a generic safe string in production (the real exception message only appears with `app.debug` on); `request_id` is the support handle to surface in a "something went wrong, reference: ..." UI. |

---

## Auth

None of these endpoints attach a Bearer token on the request itself (they
*produce* one, or don't need one) except `GET /auth/me` and
`POST /auth/mobile-logout`, which require the token from a prior login.

### `POST /api/v1/auth/mobile-login` — No auth on the request

Throttled (`throttle:auth`). Issues the Sanctum token every other
authenticated request in this app depends on.

Request body:
```json
{ "identifier": "string (email or mobile)", "password": "string", "device_name": "string, e.g. \"mobile-app\"" }
```

Response `data` (status **201** when a token is issued; status **200** with
`token: null` when the account requires 2FA the mobile app cannot complete):
```json
{
  "token": "string | null",
  "user": {
    "id": "string", "name": "string", "email": "string|null", "mobile": "string|null",
    "student_code": "string|null", "avatar_url": "string|null", "status": "string"
  },
  "roles": ["string"],
  "permissions": ["string"],
  "required_action": "two_factor_challenge | change_password | verify_email | null",
  "portal_home": "string",
  "message": "string (present only in the token:null / 2FA-required branch)"
}
```

**Not currently consumed by the old mobile client but present on the wire:**
`required_action` and `portal_home` are always in the response body (they
come from the same `AuthMeResource` used by `/auth/me`), not just in the
2FA-required branch. The old mobile app's `ApiAuthenticatedUser` type only
reads `user`/`roles`/`permissions` and separately checks top-level
`required_action` — worth having the rebuild read `portal_home` too and use
the backend's own routing decision (`preferredPortalHome()`-equivalent)
rather than recomputing it client-side, and to handle `required_action:
"change_password"` / `"verify_email"` on a **successful** login (token
non-null), which the old app never built a screen for — see "Known gaps"
below.

### `POST /api/v1/auth/register` — No auth on the request

Throttled (`throttle:auth`). **Only establishes a web cookie session — it
never issues a Sanctum token.** This is a real, permanent backend quirk (not
a bug to route around): `RegisterController` calls `auth()->login()`, useless
to a native app on its own. The correct client-side pattern (verified — this
is what the old app does and it's the only workable approach): call this
endpoint to create the account, then immediately call
`POST /auth/mobile-login` with the same mobile+password to get a real token.

Request body:
```json
{
  "name": "string", "mobile": "string", "email": "string|null",
  "password": "string", "password_confirmation": "string",
  "preferred_language": "en | ne", "terms_accepted": true,
  "recording_policy_acknowledged": "boolean"
}
```
Response: `AuthMeResource` shape (same `user`/`roles`/`permissions`/
`required_action`/`portal_home` as above, no `token` key), status 201.

### `POST /api/v1/auth/forgot-password` — No auth on the request

Throttled (`throttle:password-reset`). Request body: `{ "identifier": "string" }`
(email, mobile, or student code — the backend resolves it to an email
internally). **Response is the bare `{ "message": "..." }` shape, not the
usual `{ data }` envelope** — the same message is always returned whether or
not the address matched, by design (never confirms which accounts exist).

### `POST /api/v1/auth/reset-password` — No auth on the request

Throttled. Completes a reset from the emailed link — not currently used by
an in-app screen (the reset itself happens via the emailed link/web page,
same as the web app). Body: `{ "token", "email", "password", "password_confirmation" }`.
Response: bare `{ "message": "..." }`.

### `GET /api/v1/auth/me` — Auth required

Called on every cold start (after reading the token from SecureStore) to
resolve the current user before declaring the session authenticated — the
user object is deliberately **never persisted locally**, so a role/permission
change made elsewhere takes effect on next app open. Response: same
`AuthMeResource` shape as above (no `token` key). `Cache-Control: no-store,
private` — never cache this response.

### `POST /api/v1/auth/mobile-logout` — Auth required

Revokes `$request->user()->currentAccessToken()` server-side. Response: bare
`{ "message": "Signed out." }`.

**Known gap, flagged for the rebuild to fix:** the old mobile app's
`signOut()` (`session-store.ts`) only clears the local SecureStore token and
in-memory state — it **never calls this endpoint**. The Sanctum token stays
valid on the backend indefinitely after a local "sign out," which is a real
security gap (a captured/leaked token from a "signed out" device keeps
working) and also means the personal-access-tokens table accumulates rows
that are logically dead but never revoked. The rebuild should call
`POST /auth/mobile-logout` as part of sign-out — fire-and-forget is fine
(the same pattern already used for the push-token unregister call), but it
should actually fire.

### `POST /api/v1/auth/change-password` — Auth required (not used by old mobile app)

Exists on the backend (`Auth\ChangePasswordController`) but the old mobile
app used `PUT /api/v1/account/password` instead (see Profile/Security below)
for the in-app "change my password" screen. Confirm which one is the
intended path before wiring a new screen — they may serve different flows
(this one sits under `/auth/`, gated only by `auth`, not `account.usable`).

---

## Dashboard

### `GET /api/v1/student/dashboard`

No params. Response `data` (`ApiDashboard`):
```json
{
  "next_class": { /* ClassSession, or null — see Courses section for shape */ "enrollment_id": "string|null", "join_available": "boolean", "action_reason": "string|null" },
  "active_courses": [ /* Enrollment[], see Courses section, each with next_action */ ],
  "upcoming_tests": [ /* Test[] with enrollment_id, attempts_used, best_score — see Courses */ ],
  "announcements": [ /* Announcement[] with read: boolean — see Notifications */ ],
  "continue_recording": { /* Recording, or null, with enrollment_id + progress_percent */ } ,
  "payment_review_count": "number"
}
```
Everything here is scoped server-side to batches the student currently holds
active access to — no client-supplied id is trusted for scoping.

---

## Courses

### `GET /api/v1/student/courses`

List of the student's own enrollments. Response `data`: `ApiEnrollment[]`
(not paginated — this is the student's own bounded list, a plain `FlatList`
per `CODING-STANDARDS.md`'s list-size rule).

`ApiEnrollment` shape:
```json
{
  "id": "string",
  "status": "active | expired | cancelled | pending",
  "course": { "id": "string", "slug": "string", "title": "string", "short_title": "string|null", "thumbnail_url": "string|null [relative URL]" },
  "batch": { "id": "string", "title": "string", "status": "string", "schedule_summary": "string|null", "access_until": "string|null", "teacher_names": ["string"] },
  "access_end_at": "string|null",
  "progress": {
    "attendance_percent": "number", "recording_percent": "number",
    "test_percent": "number", "syllabus_percent": "number", "overall_percent": "number"
  },
  "next_action": "string|null"
}
```

### `GET /api/v1/student/courses/{enrollmentId}`

Single-enrollment detail — same `ApiEnrollment` shape as above (`next_action`
not always present here). A 404 if the enrollment doesn't belong to the
caller (scoped server-side).

### `GET /api/v1/student/courses/{enrollmentId}/classes`

Response `data`: `ApiClassSession[]`:
```json
{
  "id": "string", "enrollment_id": "string|null", "topic": "string",
  "course_title": "string|null", "batch_title": "string|null", "teacher_name": "string|null",
  "status": "scheduled | live | completed | rescheduled | cancelled",
  "starts_at": "string", "ends_at": "string",
  "join_available": "boolean", "action_reason": "string|null"
}
```

### `GET /api/v1/student/courses/{enrollmentId}/recordings`

Response `data`: `ApiRecording[]`:
```json
{
  "id": "string", "enrollment_id": "string|null", "course_title": "string|null", "batch_title": "string|null",
  "title": "string", "module_title": "string|null", "recorded_at": "string|null", "released_at": "string|null",
  "teacher_name": "string|null", "duration_seconds": "number|null", "progress_percent": "number (0-100)",
  "state": "processing | available", "thumbnail_url": "string|null [relative URL]", "youtube_video_id": "string|null"
}
```

### `GET /api/v1/student/courses/{enrollmentId}/resources`

Response `data`: `ApiResourceFile[]`:
```json
{
  "id": "string", "enrollment_id": "string|null", "course_title": "string|null", "title": "string",
  "module_title": "string|null", "file_type": "string|null", "mime_type": "string|null",
  "size_bytes": "number|null", "released_at": "string|null", "download_url": "string|null"
}
```
Note: `download_url`, if present, still needs `resolveAssetUrl()` — but the
actual per-tap download should go through `POST .../resources/{resource}/download`
below for a fresh signed URL rather than trusting a cached `download_url`.

### `GET /api/v1/student/courses/{enrollmentId}/syllabus`

Response `data`: `ApiSyllabusModule[]`:
```json
{
  "id": "string", "title": "string", "order": "number", "progress_percent": "number",
  "lessons": [{ "id": "string", "title": "string", "type": "string|null", "state": "Completed | Available", "order": "number" }]
}
```

### `GET /api/v1/student/courses/{enrollmentId}/tests`

Response `data`: `ApiTest[]`:
```json
{
  "id": "string", "enrollment_id": "string|null", "course_title": "string|null", "title": "string",
  "status": "open | scheduled | closed | result_released",
  "opens_at": "string|null", "closes_at": "string|null", "duration_minutes": "number", "total_marks": "number",
  "score": "number|null", "attempts_used": "number", "attempts_allowed": "number"
}
```

### `GET /api/v1/student/courses/{enrollmentId}/announcements`

Response `data`: `ApiAnnouncement[]` — same shape as the Notifications
section below.

### `POST /api/v1/student/courses/{enrollmentId}/lessons/{lessonId}/complete`

Body: `{ "completed": "boolean" }`. Response `data`:
```json
{ "lesson_id": "string", "completed": "boolean", "syllabus_percent": "number" }
```

### `GET /api/v1/student/courses/{enrollmentId}/attendance`

Not currently consumed by the old mobile app's Course workspace screens
(exists on the backend, no client function calls it) — available if the
rebuild wants a per-course attendance view.

### `POST /api/v1/student/classes/{sessionId}/join`

Throttled. **Side-effecting**: records provisional attendance
(`source: join_link`, weakest of three priority levels — manual and
Zoom-import both override it, never the reverse) — call this only when the
student actually taps Join, never prefetch. Response is the "destination"
shape:
```json
{ "data": { "url": "string [absolute — Zoom join URL, not a backend media path]", "expires_at": "string", "passcode": "string|null", "note": "string|null" } }
```
Possible `409` conflicts, all safe to show `message` as-is: `join_window_closed`
(outside the configured before/after window), `class_not_started` (teacher
hasn't started it yet — the scheduled window being open isn't enough),
`join_link_unavailable` (Zoom link not ready). Possible `403 forbidden` with
code `enrollment_inactive`.

### `POST /api/v1/student/recordings/{recording}/playback`

**Side-effecting**: records/updates watch progress (high-water-mark, never
regresses) as well as minting the URL — call only when playback genuinely
starts. Body (optional): `{ "progress_percent": "number 0-100", "position_seconds": "number" }`.
Response:
```json
{
  "data": {
    "url": "string", "expires_at": "string",
    "resume_at_seconds": "number", "provider": "string",
    "watermark": { /* anti-piracy overlay payload, regenerated per call, deliberately not cacheable */ }
  }
}
```
**Deferred in the old app, flagged as real remaining work, not scope creep
for the rebuild to skip:** rendering the `watermark` overlay in an actual
embedded player. The old app hands off to the device's browser/player via
`Linking.openURL()` instead, which cannot render the watermark at all — that
was an explicit, acknowledged gap, not an oversight.

### `PATCH /api/v1/student/recordings/{recording}/progress`

Throttled. Lightweight periodic check-in (no fresh signed URL, no watermark
regeneration) — call this from an already-loaded player instead of
re-calling `playback` every ~15s. Same body shape as `playback`. Response:
```json
{ "data": { "progress_percent": "number", "completed": "boolean" } }
```

### `GET /api/v1/student/recordings`, `GET /api/v1/student/recordings/{recording}`

Cross-course recordings library — exists on the backend, supports `?q=`
search + pagination on the index. Not wired into the old mobile app (the
equivalent content is reachable per-course already) — a legitimate candidate
to add in the rebuild since the endpoint already exists and works.

### `GET /api/v1/student/resources`, `POST /api/v1/student/resources/{resource}/download`

Same "cross-course library, backend-ready, not yet wired" situation as
recordings above. `download` returns the standard destination shape plus
`filename`/`size_bytes`; always issues a **fresh** signed URL per tap, never
reuse a cached one.

### Tests / attempts

- `GET /api/v1/student/tests/{test}/launch` → `ApiTestLaunch`:
  ```json
  { "id","title","course_title","total_marks","duration_seconds","attempts_used","attempts_allowed","status","can_start": "boolean","reason": "string|null" }
  ```
- `POST /api/v1/student/tests/{test}/attempts` (throttled) — starts an
  attempt. Response `ApiAttempt`: includes `server_now` and `expires_at` —
  **the countdown must be computed against the server's clock, not the
  phone's**, exactly as the old app already does; a phone with a wrong clock
  must not get extra/less time.
- `PATCH /api/v1/student/attempts/{attempt}/responses` (throttled) — autosave.
  Body: `{ "answers": [{ "question_id", "response": "string[]|null" }], "flagged_question_ids": ["string"] }`.
  Response: `{ "data": { "saved_at", "seconds_remaining" } }`.
- `POST /api/v1/student/attempts/{attempt}/submit` (throttled) — body
  `{ "automatic": "boolean" }` (true for the auto-submit-at-zero path).
  Response: `{ "data": { "attempt_id", "result_path" } }`.
- `GET /api/v1/student/attempts/{attempt}/result` → `ApiAttemptResult`
  (handles both `release_state: "released"` and `"pending"` — a pending
  result must show a distinct "awaiting grading" state, not a blank/zero
  score).

---

## Courses — catalogue and enrollment (public + student)

### `GET /api/v1/public/courses` — No auth

Query: `?page=&q=`. Paginated `ApiCatalogueCourse[]`.

### `GET /api/v1/public/courses/{slug}` — No auth

Single `ApiCatalogueCourse`:
```json
{
  "id","slug","title","short_title","short_description","description",
  "category": { "id","name" } ,"thumbnail_url": "[relative URL]",
  "access_type": "free | paid", "starting_price_npr": "number", "original_price_npr": "number|null",
  "published": "boolean", "features": ["string"], "modules_count": "number|null", "lessons_count": "number|null",
  "batches": [{ "id","title","status","start_at","access_until","schedule_summary","price_npr","capacity","teacher_names": ["string"] }],
  "teacher": { "id","name","slug" } 
}
```

### `POST /api/v1/student/enroll-free`

Throttled. Body: `{ "batch_id": "string" }`. Response:
`{ "data": { "enrollment_id", "course_title" } }`.

### `GET /api/v1/student/payment-options`

Query: `?batch_id=`. Response `ApiPaymentOptions` — **the client never
decides the price**, `expected_amount_npr` is server-computed:
```json
{
  "batch_id","batch_title","course_title",
  "expected_amount_npr": "number",
  "seats_remaining": "number|null", "already_enrolled": "boolean", "pending_review": "boolean",
  "methods": [{ "id","name","account_name","account_identifier" }]
}
```

### `POST /api/v1/student/payments` — multipart/form-data

Throttled + idempotent. Fields (exact backend validation, `SubmitPaymentRequest`):

| Field | Rule |
|---|---|
| `batch_id` | required, must exist |
| `payment_method_id` | required, must exist and be active |
| `amount_npr` | required integer, 1–10,000,000 |
| `payer_name` | required string, 2–120 chars |
| `transaction_reference` | optional, max 120 |
| `paid_at` | required date, cannot be future, cannot be more than 1 year ago |
| `note` | optional, max 500 |
| `proof_file` | required file, jpg/jpeg/png/webp/pdf, size cap from `lms.uploads.proof_max_kb` config (default 5120KB) |

Response: `{ "data": { "id", "status" } }`, status 201.

### `POST /api/v1/student/payments/{payment}/proof`

Issues a signed view link to the student's *own* uploaded evidence. Standard
destination shape. 404 if no proof on file.

### `POST /api/v1/student/payments/esewa/checkout`, `POST /api/v1/student/payments/esewa/callback`

eSewa online checkout — exists on the backend, **not wired into the old
mobile app at all** (flagged in its roadmap as a known remaining gap, not a
silent omission). A real candidate for the rebuild's payment flow if eSewa
online checkout (vs. manual proof-upload) is in scope — needs its own
request/response investigation against `Student\EsewaController` before
building against it, since it wasn't verified as part of this pass.

---

## Payments (list) and Receipts

### `GET /api/v1/student/payments`

Query: `?page=`. Paginated `ApiPayment[]`:
```json
{
  "id","status": "draft | submitted | under_review | approved | rejected | refunded | cancelled",
  "expected_amount_npr","submitted_amount_npr","payment_method","transaction_reference": "string|null",
  "submitted_at": "string|null", "rejection_reason": "string|null", "proof_preview_available": "boolean",
  "course_title": "string|null", "batch_title": "string|null", "receipt_id": "string|null"
}
```

### `GET /api/v1/student/receipts`

Query: `?page=`. Paginated `ApiReceipt[]`:
```json
{ "id","payment_id","issued_at","student_name","student_code","payment_reference","payment_method","course_title","batch_title","amount_npr" }
```

### `GET /api/v1/student/receipts/{receiptId}`

Single `ApiReceipt`. Scoped through the payment's `user_id` — another
student's receipt id 404s (deliberately, not a 403 — doesn't confirm the
record exists).

### `POST /api/v1/student/receipts/{receiptId}/download`

Standard destination shape plus `filename` (e.g. `receipt-<number>.pdf`).
Fresh signed URL every call — never cache.

---

## Notifications

### `GET /api/v1/student/notifications`

No pagination — capped at 50 server-side, newest/pinned first. Response
`data`: `ApiAnnouncement[]`:
```json
{
  "id","title","summary": "string|null","body": "string|null","course_title": "string|null",
  "published_at": "string|null","pinned": "boolean","read": "boolean","href": "string|null"
}
```

### `GET /api/v1/student/announcements`

Same underlying feed as notifications, `read` flag omitted from the intent
(framed as "announcements" rather than "my notifications") but the resource
shape is identical — same endpoint logic, `markable: false` internally.

### `POST /api/v1/student/announcements/{announcement}/read`

No body. Response: `{ "data": { "read": true } }`. 404 if the announcement
isn't actually visible to this student (scoped, not just "any id works").

---

## Profile / Security (shared across all 4 portals — `/api/v1/account/*`)

Every route here requires `auth` + `account.usable` middleware (an account
must be in a usable state — not suspended, etc.) but is **role-agnostic** —
the same endpoints serve Student, Teacher, Staff, and Admin.

### `GET /api/v1/account/profile`

Response `data` (`ApiAccountProfile`):
```json
{
  "id","name","email": "string|null","mobile": "string|null",
  "identity_code": "string|null","avatar_url": "string|null [relative URL]",
  "two_factor_enabled": "boolean","two_factor_required": "boolean",
  "sessions": [{ "id","device","browser","platform","location": "string|null","last_active_at","current": "boolean" }]
}
```
`Cache-Control: no-store, private`. `sessions` is empty array when
`session.driver` isn't `database` (dev/test config) — don't treat an empty
list as an error state. `current` is only ever `true` for a request that
itself has a real session store — **a Bearer-token (mobile) request never
has a "current" session**, so every row in the list from a mobile client
will show `current: false`, which is correct, not a bug — there's no
concept of "this session" for a token-authenticated caller browsing its
*other* (possibly web) sessions.

### `PATCH /api/v1/account/profile`

Body (all optional, `sometimes`): `{ "name", "email": "string|null", "mobile": "string|null", "locale": "en|ne" }`.
Changing `email` clears `email_verified_at` server-side (re-triggers a
`verify_email` required-action on next `/auth/me` if the settings have email
verification on). Response: same shape as `GET .../profile` (re-fetched).

### `POST /api/v1/account/avatar` — multipart/form-data, throttled + idempotent

Field: `avatar` (image, jpg/jpeg/png/webp, size cap from
`lms.uploads.image_max_kb`, default 2048KB). Response:
`{ "data": { "avatar_url": "[relative URL]" } }`. Deletes the previous
avatar file server-side.

### `DELETE /api/v1/account/avatar`

No body. Response: bare `{ "message": "Photo removed." }`.

### `PUT /api/v1/account/password`

Body: `{ "current_password", "password", "password_confirmation" }`.
**Side effect: revokes every other session/token for this user** (this
device/token stays signed in). Response: bare
`{ "message": "Your password has been updated on this device and others were signed out." }`.
422 with `current_password` field error if the current password is wrong.

### `POST /api/v1/account/sessions/revoke-others`

Body: `{ "password": "string" }` — password-confirmed, security-sensitive.
Response: `{ "data": { "revoked": "number" } }`. 422 with `password` field
error if wrong.

### `POST /api/v1/account/two-factor/setup` — two-step, same endpoint both times

**Step 1** (no `code` in body): starts setup, response
`{ "data": { "enabled": false, "secret": "string", "otpauth_url": "string" } }`
(`Cache-Control: no-store`). The pending secret is cached server-side keyed
by user id for 10 minutes — not tied to a session, works identically for
token auth.

**Step 2** (body: `{ "code": "string" }`): confirms against the pending
secret. Response `{ "data": { "enabled": true, "recovery_codes": ["string"] } }`
— **recovery codes are shown exactly once**, the rebuild must persist them
in the UI (copy-to-clipboard / can't-dismiss-without-acknowledging) since
there's no way to re-fetch them later. `409 no_pending_setup` if step 2 is
called without a live step-1 secret (expired or setup never started) — the
UI should restart setup from step 1 on this code, not show a generic error.
422 with `code` field error for a wrong TOTP code.

### `POST /api/v1/account/device-tokens`

Body: `{ "expo_push_token": "string", "platform": "ios|android" (optional) }`.
`updateOrCreate` semantics — safe to call redundantly on every cold start
(what the old app does). A token that reappears under a different account is
reassigned, not duplicated. Response: `{ "data": { "registered": true } }`, 201.

### `DELETE /api/v1/account/device-tokens`

Body: `{ "expo_push_token": "string" }`. Response:
`{ "data": { "removed": true } }`. Call on sign-out, fire-and-forget (must
never block or delay sign-out on this call's network round-trip).

---

## Support

### `GET /api/v1/student/support`

Response `data` (`ApiSupportOverview`):
```json
{
  "courses": [{ "id","title" }],
  "contact": { "phone": "string|null","whatsapp": "string|null","email": "string|null","hours": "string|null" },
  "faqs": [{ "id","question","answer" }],
  "tickets": [{
    "id","reference","subject","status": "open|pending|resolved|closed",
    "created_at","resolved_at": "string|null","reply_count": "number","updated_at"
  }]
}
```
`courses` is the student's own enrollments (`{id, title}` pairs — `id` here
is the **enrollment id**, used as the "related course" field on the new-
ticket form) — this field was previously missing from the response entirely
in an earlier backend version per the code comment; confirm it's present
before assuming the new-ticket course picker will populate.

### `POST /api/v1/student/support-tickets`

Throttled + idempotent. Body:
```json
{ "subject": "string, max 180", "category": "string, max 40 (optional)", "message": "string, 10-4000 chars", "enrollment_id": "string|null (must be one of the caller's own enrollments)" }
```
Response: `{ "data": { "id", "reference", "status" } }`, status 201.
`409 support_tickets_disabled` if the institution has turned support tickets
off (`FeatureGate::supportTickets()`) — show the message as-is, it already
names the phone/WhatsApp fallback.

**Confirmed backend limitation, not a mobile bug to "fix" — a product
decision for whoever owns this:** there is no student-scoped
ticket-*detail*/thread endpoint. The only detail endpoint,
`GET /api/v1/support/tickets/{id}`, is gated by `permission:support.view`,
which real students don't have — calling it as a student 403s. The old app
correctly built no ticket-thread screen for Student rather than shipping a
broken one; the rebuild should do the same unless the backend gains a
student-scoped equivalent (which would be a backend change, out of scope per
the brief).

---

## Summary of confirmed gaps worth carrying into the rebuild's planning

1. **Sign-out doesn't revoke the token server-side.** `POST /auth/mobile-logout`
   exists and works but the old app's `signOut()` never calls it — see Auth
   section. Fix this in the rebuild.
2. **`required_action: "change_password"` / `"verify_email"` on a successful
   mobile login is unhandled.** The login response can carry this on a
   *successful* login (non-null token), not just the 2FA case — the old app
   only ever branches on token-null. Worth a real screen or explicit decision
   to defer it, not a silent gap.
3. **eSewa online checkout** (`payments/esewa/checkout` + `/callback`) exists
   on the backend and is completely unwired on mobile — needs its own
   request/response verification pass against `Student\EsewaController`
   before building against it (not done as part of this document).
4. **Support ticket detail is student-unreachable by design of the current
   permission model** — not fixable from the mobile side; flag it rather
   than build around it with a client-side workaround.
5. **Recording/resource cross-course library endpoints exist and work**
   (`GET /student/recordings`, `GET /student/resources`) but were never
   wired into the old app's navigation — legitimate scope to add since the
   backend contract is already there and verified.
