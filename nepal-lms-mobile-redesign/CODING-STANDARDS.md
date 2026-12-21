# Coding standards — nepal-lms-mobile rebuild

Companion to `TECH-STACK.md` (what's used and why) and `API-CONTRACT.md`
(exactly what the backend expects and returns). This document is the "how we
write it" rulebook — most of it is carried over unchanged from the old
`nepal-lms-mobile/docs/CODING-STANDARDS.md` because it was already correct;
where something changes because of a new tool (Sentry, tests, Prettier), it's
called out explicitly rather than silently folded in.

## Folder structure

```
src/
  app/                        — Expo Router routes only. A file here is a URL,
                                 not a place for large inline JSX trees.
    (auth)/                   — login, register, forgot-password (skipAuth routes)
    (student)/                — student portal routes, tab layout + role guard
    (teacher)/                — teacher portal routes
    (staff)/                  — staff portal routes
    (admin)/                  — admin portal routes
    _layout.tsx                — root layout: session hydration, Sentry init,
                                  push-notification tap handling
  components/                 — reusable/shared UI, organized by feature when
                                 a feature has enough of its own (e.g.
                                 components/account/*, components/admin/*),
                                 flat when it doesn't
  lib/
    api/
      client.ts                — apiFetch wrapper: base URL, Bearer header,
                                  NormalizedApiError construction
      contracts.ts              — ApiResponse<T>, PaginatedResponse<T>,
                                   NormalizedApiError, ApiErrorPayload types
      assets.ts                 — resolveAssetUrl() — the media-URL-prefixing
                                   fix, see API-CONTRACT.md
    auth/
      api.ts                    — loginWithPassword, registerStudent,
                                   requestPasswordReset, fetchCurrentUser
      session-store.ts          — the one Zustand store: token, user, status
      secure-token.ts           — expo-secure-store read/write/clear
      roles.ts                  — role → portal-home mapping
      use-require-portal-role.tsx — navigation guard hook
    data/
      api-dtos.ts                — wire-shape types (snake_case), one type
                                    per backend Resource, grows alongside
                                    screens per API-CONTRACT.md
      adapters.ts                 — ApiXxx → domain-type mapping
                                     (snake_case → camelCase, status-enum
                                     relabeling, resolveAssetUrl() calls)
      format.ts                   — date/duration/file-size formatting
      student.ts, course.ts, catalogue.ts, attempts.ts, account.ts, ... —
                                     one file per API area, each exporting
                                     plain async functions the TanStack Query
                                     hooks call — never raw fetch in a
                                     component
    push/
      register-device.ts          — device-token register/unregister
  hooks/                          — TanStack Query hooks (useDashboardQuery,
                                    usePaymentsInfiniteQuery, etc.) — thin
                                    wrappers around lib/data/*.ts functions,
                                    query-key ownership lives here
  constants/
    config.ts                     — API_BASE_URL, IMAGE_PLACEHOLDER_BLURHASH
    theme.ts                      — non-className token re-exports, see
                                    TECH-STACK.md's "Token wiring" section
    navigation.ts                 — route-path constants where a typed route
                                    string needs a single source of truth
  types/
    lms.ts                        — domain types adapters.ts maps into
                                    (EnrollmentSummary, Dashboard, Payment, …)
__tests__/ or *.test.ts co-located — see "Testing" below
.maestro/                          — E2E flow YAML files, repo root
```

This is the same shape the old app converged on after 6 phases of real
screens — it's proven, not a guess. The one deliberate addition is
`src/hooks/` as an explicit layer for TanStack Query hooks; the old app
sometimes inlined `useQuery` calls straight into screen files, which was fine
at its scale but the rebuild should keep query-key ownership in one place per
API area from day one rather than let it re-drift back into screens.

## Naming conventions

- **Files:** kebab-case (`session-store.ts`, `sign-out-button.tsx`) — matches
  `nepal-lms-frontend`.
- **Path alias:** `@/` → `src/`. Never a relative `../../../` chain.
- **Components:** PascalCase export, kebab-case filename
  (`course-card.tsx` exports `CourseCard`).
- **Query hooks:** `use<Noun>Query` / `use<Noun>InfiniteQuery` /
  `use<Verb>Mutation` (`useDashboardQuery`, `usePaymentsInfiniteQuery`,
  `useMarkAnnouncementReadMutation`).
- **API DTO types:** `Api<Noun>` for wire shapes (`ApiEnrollment`), plain
  `<Noun>` for the mapped domain type (`EnrollmentSummary`) — never let a
  screen import an `Api*` type directly; it goes through `adapters.ts` first.

## State management rules

- **One Zustand store** (`lib/auth/session-store.ts`) for genuinely global
  client state — session token, user, auth status. Resist creating a second
  store per feature; if something feels like it needs global state, check
  first whether it's actually server state (→ TanStack Query) or
  screen-local state (→ `useState`/`useReducer` in the screen or a nearby
  component).
- **Every server read goes through TanStack Query**, never a raw `useEffect`
  + `useState` fetch. This is what gives caching, retry, and
  refetch-on-reconnect for free — it also means a screen never has to
  hand-roll a loading/error/data tri-state.
- **Mutations invalidate the specific query keys they affect**, not a
  blanket refetch-everything — mirrors the backend's own "invalidate the
  specific cache tag" discipline. Own query keys as constants per API area in
  `src/hooks/`, not inline string literals repeated at each call site.
- **The token lives in memory (Zustand) as the single source of truth for
  request signing.** `expo-secure-store` is only touched at cold start
  (hydrate), sign-in, and sign-out — never per-request; reading SecureStore
  is async and hits the OS keychain, which would add latency to every screen
  if done per call.
- **The user profile is never persisted locally.** Re-fetch `/auth/me` on
  every cold start so a role/permission change made elsewhere takes effect
  on next app open, not on a stale cached copy.

## API client design pattern — preserve this contract exactly

The backend cannot change, so the client-side contract described here is not
a style preference — it's load-bearing. See `API-CONTRACT.md` for the full
verified endpoint list; this section is the *pattern* the client code follows
everywhere it talks to those endpoints.

- **One `apiFetch<T>(path, options)` wrapper.** Every request goes through
  it — no ad hoc `fetch()` calls in screens or hooks. It owns:
  - Prefixing `API_BASE_URL` and setting `Accept: application/json` /
    `Content-Type: application/json` (skipped for `FormData` bodies, which
    set their own multipart boundary).
  - Attaching `Authorization: Bearer <token>` from the in-memory session
    store, unless `skipAuth: true` is passed (only `/auth/mobile-login`,
    `/auth/register`, `/auth/forgot-password`, and the public catalogue
    endpoints skip this).
  - Normalizing every error — network failure, non-2xx response, anything —
    into one `NormalizedApiError` shape:
    ```ts
    type NormalizedApiError = {
      status: number;
      code: string;
      message: string;
      requestId?: string;
      validation?: Record<string, string[]>;
      retryable: boolean;
    };
    ```
    A network failure that never reached the server normalizes to
    `status: 0`. This is the **only** error type application code branches
    on — never parse `error.message` strings to decide behavior, always
    check `error.code` against the backend's stable machine codes
    (`validation_failed`, `unauthenticated`, `forbidden`, `not_found`,
    `rate_limited`, `conflict`, `session_expired`, `server_error`, or a
    domain-specific code — see `API-CONTRACT.md`'s error section for the
    full list verified against the backend's exception renderer).
  - On a 401 from any authenticated request, clearing the session
    (`useSessionStore.getState().signOut()`) — this is the **only** place a
    401 is handled. No individual screen or hook should special-case 401;
    the root layout's navigation guard reacts to the session status change
    and redirects to `/login` on the next render.
- **Typed call sites, always.** `apiFetch<T>(...)` is generic — every call
  site supplies a real response type mirrored from `API-CONTRACT.md` /
  `api-dtos.ts`, never `any` or a loose `Record<string, unknown>`.
- **`resolveAssetUrl()` for every media path the backend returns.** The
  backend's media/thumbnail/avatar/signed-download URLs are
  **origin-relative** (`/storage/...`, `/media/...?signature=...`) — this is
  correct for the web app (proxied through Next.js on the browser's own
  origin) but a mobile app has no such proxy and no "current origin" to
  resolve against. Every place a URL like this is rendered
  (`<Image source={{ uri }} />`, `Linking.openURL(url)`, a download call)
  must pass it through `resolveAssetUrl()` first, which prefixes
  `API_BASE_URL` and passes already-absolute URLs through unchanged. This is
  a real, easy-to-miss bug class carried over verbatim from the old app's
  architecture notes — see `API-CONTRACT.md` for the specific endpoints that
  return relative paths.
- **Signed/short-lived destinations are never cached or prefetched.**
  Endpoints like class-join, recording playback, resource download, and
  receipt download mint a fresh signed URL (and, for class-join, record
  provisional attendance as a side effect) on every call — fetch them only
  at the moment the user actually taps the action, never speculatively.

## Performance rules

Carried over from the old app because they were already right, plus one
addition (React Compiler) that changes the "when to hand-optimize" default.

- **Lists.** Never `.map()` a growable list into a `ScrollView`. `FlatList`
  for anything small and genuinely bounded (one batch's roster, one
  enrollment's own course list). `@shopify/flash-list` v2 for anything that
  can grow past a screenful (students, payments, notifications, receipts,
  recordings/resources libraries) — it recycles views and, as of v2, needs
  no `estimatedItemSize` guess.
- **Images.** `expo-image`'s `<Image>`, never core RN `Image`. Always set an
  explicit `contentFit` and a `placeholder`/`blurhash` for anything loaded
  over the network; local camera/gallery captures skip the blurhash (no
  network fetch to mask).
- **Re-renders.** React Compiler (`experiments.reactCompiler: true`,
  see `TECH-STACK.md`) auto-memoizes components and values at build time —
  this changes the old rule from "measure before adding
  `useMemo`/`useCallback`" to **"the compiler handles the common case;
  reach for manual memoization only after the Profiler shows the compiler
  genuinely missed something specific."** Still never optimize on a hunch —
  the measurement discipline stays, only the default outcome of "did I need
  to do anything" shifts.
- **Animations.** Anything that animates (transitions, gestures, loading
  states) runs on the UI thread via Reanimated, never driven from JS-thread
  state — a JS-thread animation drops frames the moment the JS thread is
  busy (a fetch resolving, a list re-rendering), which reads as stutter on a
  mid-range Android device even when it's invisible on a simulator.
- **Navigation.** Expo Router's default stack is native-stack-backed
  (native transitions). Don't reach for a custom JS-driven transition unless
  there's a specific, demonstrated design requirement the native stack
  genuinely can't express.
- **Bundle/startup.** Watch `expo export`'s printed bundle size per release,
  the same "catch the trend, don't wait for a complaint" discipline as
  before.

## Testing approach

New for the rebuild — the old app shipped with zero automated tests (a
defensible bet for a first-pass scaffold, not for a deliberate rebuild). See
`TECH-STACK.md` for the tool choices and why; this section is the "what to
actually test" rule.

- **Unit tests (Jest):** every function in `lib/data/adapters.ts` (pure
  input → output, cheap, high-value — a silent mapping bug here breaks a
  screen's data with no compile error), the API client's error-normalization
  path in `lib/api/client.ts` (this contract is exactly the kind of thing
  that silently drifts and breaks every screen at once), and any non-trivial
  zod schema / form-validation logic.
- **Component tests (React Native Testing Library):** shared components with
  real logic branches — `FormField`, `StatusBadge`, skeleton components,
  anything with conditional rendering based on props/state. Test user-facing
  behavior (what renders, what a tap does), not implementation details.
  Skip whole-screen snapshot tests — low signal relative to their
  maintenance cost as screens evolve.
- **E2E (Maestro):** a small, curated set of critical-path flows per portal —
  login → dashboard, browse-course → enroll-free, submit-a-payment,
  join-a-class (up to the point of leaving the app, not the actual meeting).
  Not a goal to cover every screen — cover what would be genuinely bad to
  silently break.
- **What NOT to chase:** 100% coverage as a metric, visual regression
  testing, full multi-portal E2E matrices. All real tools, disproportionate
  to a small team's actual risk here.
- Run `npx jest` and any Maestro smoke flows as part of the same "sanity
  check before merging" habit `lint`/`tsc` already have — not a separate,
  skippable step.

## Error handling and monitoring

- `@sentry/react-native` (see `TECH-STACK.md`) captures unhandled JS
  exceptions and native crashes automatically once initialized in the root
  layout — no per-screen wiring needed for the baseline.
- For errors the app *expects* and handles gracefully (a `NormalizedApiError`
  from a failed mutation, a validation error), don't also report them to
  Sentry as exceptions — that's normal operation, not a bug. Reserve Sentry
  for genuinely unexpected failures (a crash, a response that fails to parse,
  a state the app assumed couldn't happen).
- Every screen that fetches data renders three states explicitly: loading
  (a `Skeleton`-family component, not a bare spinner — carried over from the
  old app's design pass, it's perceived as faster at the same real wait
  time), error (render `NormalizedApiError.message`, never a raw stack trace
  or `error.toString()`), and empty (a real empty state, not just "no rows
  rendered" with no explanation).

## Styling

- NativeWind `className` is the only styling approach — don't mix in
  `StyleSheet.create` for new components unless something is provably
  impossible in NativeWind (rare, and worth a comment explaining why when it
  happens). Two parallel styling systems in one codebase is a maintenance
  cost with no offsetting benefit.
- Tokens come from `tailwind.config.js`'s `theme.extend`, sourced from
  `DESIGN-SYSTEM.md` — never hardcode a hex color, spacing number, or font
  size inline in a `className` string when a token exists for it. See
  `TECH-STACK.md`'s "Token wiring" section for how tokens get into the
  config in the first place.
- Run Prettier with `prettier-plugin-tailwindcss` before committing —
  consistent class ordering keeps diffs reviewable across a team; don't rely
  on manual discipline for this.

## Screens vs. components

A file under `src/app/` is a route and should mostly compose components, not
contain large inline JSX trees — pull anything reused (or just large) into
`src/components/`. Portal-agnostic screens (account/security screens,
anything that only ever calls `router.back()` and takes no hardcoded portal
path) belong in a shared `src/components/<feature>/*-screen.tsx` location
with a one-line re-export per portal route, exactly like the old app's
`src/components/account/` extraction — don't let four portals drift into
four copies of the same password-change screen.

## Lint/format tooling

- **ESLint** (`eslint-config-expo` flat config) — the only linter, keep the
  existing ignore list (`dist/*`, `.expo/*`, `node_modules/*`).
- **Prettier + `prettier-plugin-tailwindcss`** — new (see `TECH-STACK.md`).
  Add a `format` script (`prettier --write .`) and wire it into whatever
  pre-commit mechanism `nepal-lms-frontend` already uses, rather than
  introducing a second, inconsistent one.
- **TypeScript strict mode**, checked with `npx tsc --noEmit` — treat a red
  `tsc` the same as a failing test, not an advisory warning.
