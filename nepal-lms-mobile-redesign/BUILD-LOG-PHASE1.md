# Phase 1 build log — foundation layer

Written by the agent that deleted and rescaffolded `nepal-lms-mobile` per
`TECH-STACK.md`, `DESIGN-SYSTEM.md`, `CODING-STANDARDS.md`, and
`API-CONTRACT.md` (all in this folder). Scope was explicitly the
**foundation only** — scaffold, tokens, brand assets, shared component
library, API client + auth flow, and a navigable Student-portal shell with
placeholder screens. Two other agents build real screen content next. This
document is written for them.

Verified clean before reporting done: `npx expo export` (iOS + Android
bundles), `npx tsc --noEmit`, `npx eslint .`, `npx jest` (8 passing tests).

---

## 1. What was scaffolded

- Deleted the old `nepal-lms-mobile` (confirmed clean/fully-committed via
  `git status`/`git log -1` first) and rescaffolded with
  `create-expo-app@latest --template blank-typescript`, landing on the
  versions `TECH-STACK.md` targeted: **Expo `~57.0.22`, React Native
  `0.86.3`, React `19.2.3`** (New Architecture on by default, no legacy path).
- Installed the full "decisions at a glance" stack: `expo-router`,
  `nativewind` v4 + `tailwindcss` v3 (NativeWind v4 pins to Tailwind v3, not
  v4 — see deviations), `@tanstack/react-query` v5, `zustand` v5,
  `react-hook-form` + `@hookform/resolvers` + `zod` v4, `@shopify/flash-list`
  v2, `expo-image`, `react-native-reanimated` v4 (+ its new
  `react-native-worklets` peer dependency — Reanimated 4 split worklets out
  into a separate package; not mentioned in TECH-STACK.md since that's an
  implementation detail, but required for the Babel plugin to resolve) and
  `react-native-gesture-handler`, `@sentry/react-native`, Jest + `jest-expo`
  + React Native Testing Library, ESLint (`eslint-config-expo` flat config),
  Prettier + `prettier-plugin-tailwindcss`, `@expo-google-fonts/*` for the
  three fonts.
- `experiments.typedRoutes` and `experiments.reactCompiler` are both `true`
  in `app.json`, carried forward per TECH-STACK.md.
- Folder structure matches `CODING-STANDARDS.md` exactly: `src/app/`
  (routes only), `src/components/`, `src/lib/{api,auth,data,push}/`,
  `src/hooks/`, `src/constants/`, `src/types/`, `__tests__/`, `.maestro/`.
- `@/*` path alias → `./src/*` (matches `nepal-lms-frontend`'s convention).
- A `.npmrc` with `legacy-peer-deps=true` was added — Expo Router's web
  support pulls in a `react-dom` version one minor ahead of what `expo`
  itself pins for `react`, which trips npm's strict peer resolution on a
  clean install. This is a pre-existing upstream mismatch, not something
  introduced here; every dependency still deduplicates to a single `react`
  version (verified with `npm ls`) and nothing was force-installed onto an
  incompatible version.

## 2. Deviations from the specs, and why

1. **Tab bar has 4 items, not 5.** `DESIGN-SYSTEM.md` §8's summary line lists
   the tab bar as "Home, Courses, Payments, Notifications, Profile" (5
   items), but its own §8.6 (Notifications) says Notifications is explicitly
   "kept off the tab bar" and reached via the dashboard bell — and every
   other individual section (§8.4 Payments, §8.5 Receipts, §8.8 Support) is
   internally consistent with that. I trusted the more detailed, more
   consistent sections over the summary line and shipped **Home, Courses,
   Payments, Profile** as the 4 tabs, with Notifications/Receipts/Support
   reached as pushes. This is a two-line change in
   `src/app/(student)/(tabs)/_layout.tsx` if the intent was actually 5 tabs
   — flagging it explicitly rather than silently picking one reading.
2. **Detail routes (course workspace, Notifications, Receipts, Profile
   sub-screens, Support) live as top-level pushes under `(student)/`, not
   nested inside each tab's own stack.** This means the bottom tab bar
   disappears while inside them (e.g. viewing Notifications). A more
   "polished" pattern nests a `_layout.tsx` Stack inside each tab folder so
   the tab bar stays visible for in-tab pushes. Kept simple for the
   foundation layer since every route is real and navigable either way —
   easy to restructure later by moving files into
   `(tabs)/profile/{edit,change-password,two-factor,sessions}.tsx` etc. and
   giving that folder its own `_layout.tsx`.
3. **`portal_home`'s exact wire value wasn't verified.** `API-CONTRACT.md`
   documents the field exists but never shows a literal example string.
   `src/lib/auth/roles.ts` guesses plausible slugs (`student`, `teacher`,
   `staff`, `admin`) and falls back to the first matching role if the guess
   is wrong. **Confirm the real value against a live login response** and
   adjust `PORTAL_HOME_ROUTES`'s keys if it's shaped differently (e.g. a
   full path instead of a slug).
4. **Skeleton shimmer is a simplified opacity pulse, not a literal
   12°-angled sweeping gradient band.** `DESIGN-SYSTEM.md` §7.12 describes a
   diagonal shimmer band; building that correctly needs a gradient library
   not in the approved stack (`expo-linear-gradient` isn't listed in
   TECH-STACK.md). `SkeletonBlock` (`src/components/ui/skeleton.tsx`) instead
   pulses opacity 1 → 0.65 → 1 every 1200ms, which reads as "loading" but
   isn't the literal spec. Revisit if a gradient-shimmer is worth the extra
   dependency.
5. **Elevation shadows are single-layer, not the two-layer CSS `box-shadow`
   the spec writes.** React Native's shadow model doesn't support layered
   shadows. `tailwind.config.js`'s `boxShadow.1`/`.2` and
   `src/constants/theme.ts`'s `ELEVATION_1`/`ELEVATION_2` both use the
   dominant single layer only (documented inline in both files).
6. **`react-hooks/immutability` and `react-hooks/set-state-in-effect` are
   disabled project-wide in `eslint.config.js`.** These React Compiler lint
   rules false-positive on Reanimated's `SharedValue.value = ...` mutation
   pattern, which is a sanctioned exception (worklets are extracted by
   Reanimated's own Babel plugin before React Compiler ever sees them — not
   an actual compiler-safety issue). Every other rule from
   `eslint-config-expo`'s flat config is still active.
7. **Sentry was installed manually, not via `npx @sentry/wizard@latest -i
   reactNative`.** The wizard requires an interactive browser login this
   environment can't do. `@sentry/react-native` is installed, config-plugged
   in `app.json`, and `Sentry.init()` + `Sentry.wrap()` are wired in
   `src/app/_layout.tsx`, gated on `EXPO_PUBLIC_SENTRY_DSN` being set (so
   local dev without a DSN doesn't make noisy no-op calls). **Still needed:**
   run the wizard for real once a Sentry project exists, to wire the EAS
   Build hook that uploads de-minified source maps.
8. **`eslint@9.39.5` pinned instead of the newer `10.x` npm resolved by
   default.** `eslint-config-expo`'s own plugin dependencies
   (`eslint-plugin-import`, `eslint-plugin-react`, etc.) cap at ESLint `^9`;
   letting npm resolve `eslint@10` produced `npm ls` "invalid" peer warnings.
   `@types/jest`, `@react-native/jest-preset` (pinned to `0.86.3` to match
   the installed `react-native` version — npm resolved `0.87.x` by default,
   which doesn't match this RN version's source layout), `babel-preset-expo`,
   and `react-native-worklets` were all added as explicit
   (dev)dependencies because they resolved as nested/un-hoisted transitive
   deps that Jest/Babel couldn't find from the project root otherwise.
9. **App icon / adaptive icon / notification icon are generated placeholders,
   not final art** — see §3 below, this is the one item explicitly flagged
   in the task brief as needing a real designer before store submission.
10. **`src/constants/navigation.ts` (mentioned in `CODING-STANDARDS.md`'s
    folder list) was not created as a separate file.** The only route-path
    constant needed so far (`PORTAL_HOME_ROUTES`) lives in
    `src/lib/auth/roles.ts`, tightly coupled to the role-mapping logic that
    owns it. Add `constants/navigation.ts` when a second unrelated set of
    route-path constants is needed (e.g. deep-link targets for push
    notifications).

## 3. Brand assets — what's real, what's a placeholder

`assets/brand/` is a byte-for-byte copy of
`nepal-lms-frontend/public/images/brand/` (`logo-512.png`, `logo-192.png`,
`logo-180.png`, `logo-32.png`, `og-image.png` — checksums verified equal).
**Never regenerate these; only copy from the source again if the web app's
files change.**

`DESIGN-SYSTEM.md` §5.1 flags two assets as real production work with no
source to copy from:

1. **A simplified adaptive-icon mark** (graduation cap + swoosh "A" only,
   dropping the wreath/wordmark/scroll).
2. **A white silhouette for Android's push-notification status-bar icon.**

Per the task brief, I derived placeholders for both myself rather than
blocking, using Python/Pillow to crop the cap+swoosh region out of
`logo-512.png` (excluding the wreath/wordmark/scroll) and produce a
monochrome cutout. They live at:

- `assets/generated/adaptive-icon-foreground-PLACEHOLDER.png` (Android
  adaptive icon foreground, referenced in `app.json`)
- `assets/generated/adaptive-icon-monochrome-PLACEHOLDER.png` (Android 13+
  themed-icon monochrome variant)
- `assets/generated/notification-icon-PLACEHOLDER.png` (Android
  status-bar notification icon, referenced in `app.json`'s
  `expo-notifications` plugin config)
- `assets/generated/adaptive-icon-background.png` (flat `accent-50` tint —
  not a placeholder in the same sense, just a solid color)

**These three `-PLACEHOLDER`-suffixed files must be replaced with real
design art before store submission** — the filename suffix is a deliberate,
visible flag. The crop is programmatic (pixel-region crop + alpha-threshold
cutout), not hand-designed, so edge anti-aliasing is rougher than real
production art would be.

`assets/icon.png` (the iOS/fallback app icon) is **not** a placeholder in
the same sense — it's `logo-512.png` centered on a white 1024×1024 square,
which `DESIGN-SYSTEM.md` §5.1 explicitly sanctions as the zero-extra-work
interim fallback ("legible at typical launcher sizes, not ideal at the
smallest ones").

Splash screen uses `logo-512.png` directly via `expo-splash-screen`'s config
plugin (both light `#F7F8FA` and dark `#0B0E13` variants wired in
`app.json`) — no custom asset needed there.

## 4. How to build on this

### 4.1 Design tokens — the one source of truth

- `tailwind.config.js` — every color/radius/typography/elevation token from
  `DESIGN-SYSTEM.md` §2–§4, transcribed directly. **Never add a raw hex or
  px value to a component; extend this file instead.**
- `src/constants/theme.ts` — the same values re-exported as plain JS for
  contexts that can't take a `className` (StatusBar color, native module
  calls, the `ELEVATION_1`/`ELEVATION_2` style objects). If a value ever
  needs to change, update **both** files in the same commit.
- Light/dark mode: semantic neutral tokens (`background`, `surface`,
  `text-primary`, etc.) are CSS variables in `src/global.css`, swapped via
  `@media (prefers-color-scheme: dark)` — `darkMode: 'media'` in
  `tailwind.config.js`. A component just writes `className="bg-surface
  text-text-primary"` and both modes work automatically. The one documented
  exception is the primary button's dark-mode fill (`accent-500` instead of
  `accent-600`, paired with dark label text) — that's expressed with an
  explicit `dark:bg-accent-500` class in `src/components/ui/button.tsx`,
  not a token swap, because it's a genuine asymmetry the design doc calls
  out by name (§2.3's "Dark-mode accent note").
- Fonts are loaded in `src/app/_layout.tsx` via `useFonts()` from the three
  `@expo-google-fonts/*` packages. Never reach for `<Text>` directly for
  anything user-visible — use `<AppText variant="...">` (below), which
  already knows which font/weight/size a given variant needs.

### 4.2 Shared component library — `src/components/ui/`

Import from the barrel: `import { Button, Card, ... } from
'@/components/ui'` (or a direct file import — both work,
`src/components/ui/index.ts` re-exports everything).

| Component | File | Key props |
|---|---|---|
| `AppText` | `text.tsx` | `variant` (`'display-lg' \| 'display' \| 'heading-lg' \| 'heading' \| 'heading-sm' \| 'body-lg' \| 'body' \| 'body-emphasis' \| 'caption' \| 'label' \| 'overline'`, default `'body'`), `numeric` (sets tabular-nums — use for every money/percent/count value), plus all `TextProps`. |
| `Button` | `button.tsx` | `label`, `onPress`, `variant` (`'primary' \| 'secondary' \| 'destructive' \| 'destructive-outline'`), `disabled`, `loading`, `fullWidth` (default `true`), `leadingIcon` (Feather glyph name). |
| `InputField` | `input.tsx` | Forwards a ref to the underlying `TextInput` — use directly as a `react-hook-form` `<Controller render={({field}) => <InputField value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} .../>}>`. Props: `label`, `error`, `containerClassName`, `multiline`, plus all `TextInputProps`. |
| `Card` | `card.tsx` | `variant` (`'hero' \| 'standard'`, default `'standard'`), `onPress` (omit for a static surface — adding it turns on the §6.1.1 press-scale). |
| `InsetGroup` | `card.tsx` | Wraps `ListRow` children; inserts a 1pt inset divider between them automatically. |
| `ListRow` | `list-row.tsx` | `title`, `subtitle`, `leading` (ReactNode, ~40pt), `trailing` (ReactNode), `chevron` (defaults to `true` when `onPress` is set and no `trailing`), `onPress`, `disabled`. |
| `StatusPill` | `badge.tsx` | `label`, `tone` (`'success' \| 'warning' \| 'danger' \| 'info'`). |
| `SelectableChip` | `badge.tsx` | `label`, `selected` — the picker-context selection chip, visually distinct from a status pill on purpose. |
| `BrandEmphasisPill` | `badge.tsx` | `label` — crimson "New/Featured/Certificate earned" pill only, never a status. |
| `LiveBadge` | `live-badge.tsx` | `variant` (`'surface' \| 'overlay'`, default `'surface'`), `label` (default `'LIVE NOW'`). Crimson, not `danger` — this is the corrected component the design doc calls out by name. |
| `Avatar` | `avatar.tsx` | `uri`, `name` (used for initials fallback + deterministic tint), `size` (`32 \| 40 \| 96`, default `40`). |
| `HomeAppBar` | `app-bar.tsx` | `eyebrow`, `greeting`, `onPressBell`, `hasUnread`, `onPressMenu`. |
| `DetailAppBar` | `app-bar.tsx` | `title`, `onBack` (omit to hide the back chevron), `trailingIcon`, `onPressTrailing`. |
| `BottomSheet` | `bottom-sheet.tsx` | `visible`, `onClose`, `children` — controlled component; handles its own mount/unmount animation, backdrop fade, and drag-to-dismiss. |
| `EmptyState` | `empty-state.tsx` | `icon` (Feather glyph), `title`, `description`, `action` (`{ label, onPress, variant? }`). |
| `SkeletonBlock` | `skeleton.tsx` | `width` (number or `"N%"`), `height`, `radius` (default 8). Compose several to mirror the real content's shape — see `ListRowSkeleton` in the same file for the pattern. |
| `showToast(message, tone?)` + `<ToastHost />` | `toast.tsx` | Imperative — call `showToast('Saved', 'success')` from anywhere (e.g. a mutation's `onSuccess`). `<ToastHost />` is already mounted once in `src/app/_layout.tsx`; nothing else to wire. |
| `Banner` | `toast.tsx` | `message`, `tone` (`'warning' \| 'danger' \| 'info' \| 'success'`), `onPress?` — persistent, inline, never auto-dismisses. |
| `SegmentedControl` | `segmented-control.tsx` | `options: string[]`, `value`, `onChange` — fixed 2–4 option filter (e.g. My Courses' Active/Completed). |
| `ChipTabs` | `segmented-control.tsx` | Same props — horizontally-scrollable version for the course-workspace sub-nav (open-ended option count). |
| `Fab` | `fab.tsx` | `icon` (default `'plus'`), `onPress`. Positions itself absolutely (bottom-right) — just drop it as the last child of a screen's root `View`. |

Two more, not in `components/ui/` since they're not generic design-system
pieces:

- `AuthHero` — `src/components/account/auth-hero.tsx` — `title`, `subtitle?`.
  The ~96pt full-logo brand moment used on the three auth screens.
- `PlaceholderScreen` — `src/components/placeholder-screen.tsx` — `title`,
  `icon?`, `description?`, `onBack?`. What every not-yet-built screen in
  this phase is made of; see §4.5 below for the full list.

### 4.3 Auth/session state — reading it from a screen

`src/lib/auth/session-store.ts` is the **one** Zustand store
(`useSessionStore`). Read only the slice you need — never subscribe to the
whole store:

```tsx
const user = useSessionStore((state) => state.user); // AuthUser | null
const status = useSessionStore((state) => state.status);
// 'idle' | 'authenticating' | 'authenticated' | 'unauthenticated' | 'requires-action'
const signOut = useSessionStore((state) => state.signOut);
```

- The token itself is never read by screen code — `apiFetch` attaches it
  automatically from the store.
- A portal's root layout (e.g. `src/app/(student)/_layout.tsx`) calls
  `useRequirePortalRole('student')` once — by the time any screen under it
  renders, the session is guaranteed authenticated with that role. Screens
  don't need their own auth checks.
- `signOut()` is synchronous-looking but fires the real
  `POST /auth/mobile-logout` revoke call in the background (fixes
  API-CONTRACT.md's "Known gap #1") and clears SecureStore — call it
  directly from a button's `onPress`, as `src/app/(student)/(tabs)/profile/index.tsx`
  does.

### 4.4 Making an authenticated API call — the pattern to copy

`src/lib/data/student.ts` + `src/hooks/use-dashboard.ts` are a complete,
working, real (not mocked) example of the full chain — copy this shape for
every new API area:

1. **`src/lib/data/api-dtos.ts`** — add the wire-shape (`snake_case`) type
   mirroring `API-CONTRACT.md` exactly, e.g. `ApiEnrollment`.
2. **`src/lib/data/adapters.ts`** — add a pure `mapEnrollment(api: ApiEnrollment): EnrollmentSummary`
   function. Any field `API-CONTRACT.md` flags `[relative URL]` gets
   `resolveAssetUrl()`'d **here**, never in a screen.
3. **`src/types/lms.ts`** — add the camelCase domain type the adapter
   returns.
4. **`src/lib/data/course.ts`** (new file, one per API area) — a plain async
   function wrapping `apiFetch<T>`:
   ```ts
   export function fetchCourses() {
     return apiFetch<ApiResponse<ApiEnrollment[]>>('/student/courses');
   }
   ```
   `apiFetch` already handles the Bearer header, JSON headers, and error
   normalization — never call `fetch()` directly.
5. **`src/hooks/use-courses.ts`** (new file) — wrap it in `useQuery`,
   mapping through the adapter, with an explicit error generic:
   ```ts
   export function useCoursesQuery() {
     return useQuery<EnrollmentSummary[], NormalizedApiError>({
       queryKey: ['courses', 'list'],
       queryFn: async () => (await fetchCourses()).data.map(mapEnrollment),
     });
   }
   ```
6. **In the screen** — render the three required states explicitly:
   ```tsx
   const courses = useCoursesQuery();
   if (courses.isPending) return <ListRowSkeleton />; // or a shape-matched skeleton
   if (courses.isError) return <AppText className="text-danger-700">{courses.error.message}</AppText>;
   if (courses.data.length === 0) return <EmptyState icon="book" title="..." />;
   return <FlashList data={courses.data} ... />;
   ```
   `courses.error` is already a typed `NormalizedApiError` — check
   `.code` to branch behavior (never `.message` text), show `.message`
   directly to the user (it's always safe/human-readable per
   `API-CONTRACT.md`).

**Mutations** follow the same shape with `useMutation` — call
`queryClient.invalidateQueries({ queryKey: [...] })` (import `queryClient`
from `src/lib/query-client.ts`) for the *specific* keys affected, never a
blanket refetch. See `src/lib/query-client.ts` for the shared client
instance (already wired with a `retryable`-aware retry policy).

**A working, live example to actually run and see**: the Dashboard tab
(`src/app/(student)/(tabs)/index.tsx`) does a real `GET /student/dashboard`
call through this exact chain today — it's not a mock.

### 4.5 Where the placeholders are

Every route below exists, is registered in its portal's `_layout.tsx`, and
is reachable by tapping through the app — but renders `PlaceholderScreen`
(or a lightly-dressed variant) instead of real content/data. This is the
full list the next two agents should replace:

- **Course workspace** (all 7 sub-screens) —
  `src/app/(student)/course/[enrollmentId]/{index,syllabus,classes,recordings,resources,tests,announcements}.tsx`.
  The persistent header + chip sub-nav shell around them
  (`.../[enrollmentId]/_layout.tsx`) is real and functional — course
  identity (thumbnail/title/batch) inside it is a placeholder string, wire
  it to `GET /student/courses/{enrollmentId}`.
- **My Courses list** — `(student)/(tabs)/courses/index.tsx` (segmented
  control and FAB are real/wired, the list itself is an `EmptyState`).
- **Payments list** — `(student)/(tabs)/payments/index.tsx` (same pattern).
- **Catalogue/Explore** — `(student)/catalogue/index.tsx`.
- **Notifications** — `(student)/notifications/index.tsx`.
- **Receipts list + detail** — `(student)/receipts/index.tsx`,
  `(student)/receipts/[receiptId].tsx`.
- **Profile sub-screens** — `edit.tsx`, `change-password.tsx`,
  `two-factor.tsx`, `sessions.tsx` under `(student)/profile/`. (The Profile
  tab's identity block, inset-group navigation rows, and Sign out button in
  `(tabs)/profile/index.tsx` are real.) **Note:**
  `(auth)/change-password-required.tsx` already has the real, working
  `PUT /account/password` mutation pattern — copy it into
  `(student)/profile/change-password.tsx` rather than re-deriving it.
- **Support + New ticket** — `(student)/support/index.tsx`,
  `(student)/support/new-ticket.tsx`.
- **Teacher/Staff/Admin portals** — `(teacher)/index.tsx`,
  `(staff)/index.tsx`, `(admin)/index.tsx` are single placeholder screens
  (with a working sign-out as their only action) so a non-student login
  doesn't 404. Full screens for these portals are explicitly out of scope
  per `DESIGN-SYSTEM.md`'s own header note (Student is the pilot portal).

### 4.6 Things NOT to touch/rebuild

- The auth flow (`src/lib/auth/*`, `src/app/(auth)/*`) is fully functional:
  login, register (with the register→login token exchange
  `API-CONTRACT.md` documents as the only workable pattern), forgot
  password, cold-start hydration, sign-out with real token revocation, and
  the `change_password`/`verify_email` required-action screens. Extend it,
  don't replace it.
- `eSewa` checkout is explicitly out of scope per the task brief — nothing
  references it, and nothing should until it gets its own investigation
  pass against `Student\EsewaController`.
- Push notifications: `expo-notifications` is installed and
  `src/lib/push/register-device.ts` has the typed API functions ready, but
  no permission request / token registration flow is wired yet (out of
  this phase's scope). The root layout's tap-listener is live and will work
  once a payload with `{ data: { href } }` actually arrives.
