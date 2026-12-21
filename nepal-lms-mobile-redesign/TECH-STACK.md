# Tech stack — nepal-lms-mobile rebuild

Research date: 2026-09-13. This is a decision record, not a tutorial — it
exists so nobody re-litigates a choice six months in without knowing why it
was made. Every "kept" choice below was re-checked against current (2026)
guidance, not carried over on autopilot; the old `nepal-lms-mobile` codebase
happened to already be current on almost everything, which is a genuinely
useful signal (it means the team has been tracking upstream, not that the
choices are exempt from re-justification).

The backend (`nepal-lms-api`) is out of scope entirely and must not change —
see `API-CONTRACT.md` for the exact surface the rebuild must keep hitting the
same way.

## Decisions at a glance

| Concern | Decision | Status |
|---|---|---|
| Framework | Expo (managed, New Architecture, **SDK 57**) | Kept |
| Navigation | Expo Router (file-based) | Kept |
| Styling | NativeWind v4 | Kept |
| Server state | TanStack Query v5 | Kept |
| Client/global state | Zustand v5 | Kept |
| Forms | react-hook-form + zod | Kept |
| Lists | `@shopify/flash-list` **v2** | Kept |
| Images | `expo-image` | Kept |
| Animation | `react-native-reanimated` v4 + `react-native-gesture-handler` | Kept |
| Compiler | React Compiler (`experiments.reactCompiler`) | Kept, now load-bearing for the performance rules |
| Error monitoring | `@sentry/react-native` | **New** — nothing currently installed |
| Testing | Jest + React Native Testing Library + Maestro | **New** — nothing currently installed |
| Icons | `@expo/vector-icons` (Feather) | Kept |
| Auth token storage | `expo-secure-store` | Kept |
| Formatting | Prettier + `prettier-plugin-tailwindcss` | **New** — ESLint alone was previously doing this job |

Nothing in this table is a placeholder guess — each row below explains what
was checked and against what alternative.

## Framework and Expo SDK version

**Target Expo SDK 57** (React Native 0.86, React 19.2), released 2026-06-30 —
confirmed the current latest SDK as of this research date (no SDK 58 exists
yet). New Architecture (Fabric/JSI) has been mandatory since SDK 55 — there
is no legacy-architecture path to accidentally fall back into, which
actually simplifies the rebuild versus the old codebase's era where opting
in was still a decision.

Scaffold with the current Expo CLI default template, not the old project's
files copied over — the old repo is being deleted, not migrated, per the
brief. See the scaffolding checklist below.

## Navigation — Expo Router (kept)

Confirmed still the standard for new Expo projects in 2026. Expo Router is a
file-based convention layer built on top of React Navigation (not a
replacement for it) — deep linking, typed routes (`experiments.typedRoutes`,
already on), and web parity come for free, and SDK 56 already decoupled
Expo Router from a hard React Navigation version pin, which removes what used
to be the main argument for staying on bare React Navigation (independent
upgrade cadence). Bare React Navigation only wins for brownfield native
integrations or highly bespoke custom transitions — neither applies here;
this is a from-scratch Expo-managed rebuild.

**Route-group structure decision carried over deliberately:** the old app
gave Admin its own route group instead of nesting under Staff's, and used a
Zustand-backed modal "SideDrawer" instead of a real drawer navigator to avoid
re-nesting every tab route a level deeper. Both were pragmatic, low-risk
calls, not technical debt — revisit only if the new design actually needs
nested tab+drawer chrome Expo Router's plain Tabs navigator can't express.

## Styling — NativeWind v4 (kept)

Checked against Tamagui and Unistyles specifically, since "premium,
highly-polished, performant, low re-render overhead" is the actual bar here,
not just "works."

- **NativeWind v4** compiles `className` strings to `StyleSheet` objects at
  build time (not runtime, unlike v2/v3) — negligible per-frame overhead,
  same Tailwind mental model as `nepal-lms-frontend`, and it's the only one
  of the three the existing web codebase already speaks fluently, which
  matters for a team maintaining both apps.
- **Tamagui** is the more powerful option — a real compiler that generates
  platform-optimized style output for both web and native, and it's the
  right call for a team building a genuinely universal (web+native,
  same-codebase) design system. This app is native-only (the Expo web target
  is a dev convenience, not a shipped product per the old ARCHITECTURE.md);
  Tamagui's extra power here is mostly unused surface area and a real
  learning-curve/setup cost for no corresponding win.
- **Unistyles** benchmarks competitively (StyleSheet-like performance with
  theming built in) but has a smaller ecosystem and nobody on the team
  already knows it — NativeWind wins on "the team already thinks in this,"
  which is worth more than a marginal runtime edge none of these three
  actually loses on at this app's scale.

Verdict: keep NativeWind v4. It genuinely is not "the choice because it's
already there" — Tamagui was the real contender and lost on fit, not
capability.

**Token wiring (this is the part that matters for the rebuild):** do **not**
invent a second token system. `DESIGN-SYSTEM.md` (produced by the design
agent, same folder) is the single source of truth for color/type/spacing/
radius scales. Consume it, don't parallel it:

1. Once `DESIGN-SYSTEM.md` exists, transcribe its token tables directly into
   `tailwind.config.js`'s `theme.extend` (`colors`, `fontSize`, `spacing`,
   `borderRadius`, etc.) — the same pattern the old app used to hand-copy
   `nepal-lms-frontend/src/app/globals.css`'s `--color-*` custom properties,
   just now sourced from the design doc instead of the web app's CSS.
2. For anything that needs the same values *outside* a `className` context
   (chart libraries, `StatusBar` `backgroundColor`, native module calls,
   `expo-splash-screen` config in `app.json`) — keep one small
   `src/constants/theme.ts` that re-exports the same literal values, not a
   second numbering scheme. This file is the *only* other place token values
   are allowed to live; if a value is needed in both places, both files get
   updated together, by hand, in the same commit — same discipline the old
   ARCHITECTURE.md already called out for the web/mobile palette copy.
3. If `DESIGN-SYSTEM.md` defines dark-mode tokens, wire NativeWind's
   `darkMode: "class"` (or `"media"`, per what the design doc specifies) —
   don't decide this unilaterally on the tech-stack side; the design doc
   owns whether dark mode ships in v1.
4. A future `packages/theme` shared workspace between web and mobile is
   still explicitly **not** worth building yet (same reasoning the old
   ARCHITECTURE.md gave) — two files kept in sync by hand is cheaper than
   the tooling until drift is actually a recurring, measured cost.

## Server state — TanStack Query v5 (kept)

Still the default in 2026 for exactly the reasons the old ARCHITECTURE.md
gave: caching, retry, refetch-on-reconnect for free, same API shape as any
future web-side usage. No credible RN-specific alternative displaced it —
it's the default pairing with any of the client-state options below.

## Client/global state — Zustand v5 (kept), not Jotai

Checked specifically because the brief asked whether something now
supersedes Zustand for small global slices. Verdict: no.

- **Zustand** — flux-style, no providers, ~1KB, wins on "one interconnected
  slice" (session: token + user + status, all read/written together) — which
  is exactly this app's actual global-state shape.
- **Jotai** — atomic model, better for many independent fine-grained pieces
  of state with different subscribers. This app has one global slice, not
  many; Jotai's strength doesn't apply, and the migration would add a mental
  model (atoms) for zero benefit.

TanStack Query + Zustand is the named 2026-standard pairing (server state vs.
client state, not competing tools) — keep the one-store discipline from the
old CODING-STANDARDS.md: one Zustand store for session, everything else that
looks like "global state" is actually server state and belongs in TanStack
Query.

## Forms — react-hook-form + zod (kept)

Confirmed still the standard pairing in 2026: RHF's uncontrolled-input model
avoids re-rendering the whole form per keystroke (matters on low-end Android,
the same reasoning the old docs gave), Zod gives schema validation with
inferred TypeScript types. TanStack Form is a real, growing alternative but
is web-first and newer/less battle-tested for RN specifically — no reason to
take on that risk for a rebuild whose goal is a better *UI*, not a form-layer
experiment.

## Lists — FlashList v2 (kept, and this one actually changed underneath)

The version pinned in the old `package.json` (`2.0.2`) is already **FlashList
v2** — a ground-up rewrite (late 2025) for the New Architecture that removes
the old `estimatedItemSize` requirement entirely and is commonly reported at
5–10x smoother than `FlatList` once lists reach the thousands-of-rows range.
Confirmed still the right choice; no migration needed, the old app already
made this call correctly. Carry over the old CODING-STANDARDS.md rule
unchanged: plain `FlatList` for small/bounded lists (one batch's roster, a
student's own course list), FlashList for anything that grows unbounded
(payments, receipts, notifications, the recordings/resources libraries).

## Images — expo-image (kept)

Still the confirmed best choice: disk+memory caching, off-JS-thread decode.
Keep the old rule verbatim: every network image sets an explicit
`contentFit` and a `placeholder`/`blurhash`; local camera/gallery captures
(the `ProofCapture` pattern) skip the blurhash since there's no network
fetch to mask.

## Animation — Reanimated v4 + Gesture Handler (kept)

Still the standard for UI-thread animation — non-negotiable for a "premium,
motion-driven" rebuild, since anything driven from JS-thread state drops
frames the moment the JS thread is busy (a fetch resolving, a list
re-rendering). Pair with `react-native-gesture-handler` for anything
gesture-driven (swipe-to-dismiss, drag interactions) the design agent's
motion spec calls for — don't hand-roll gesture recognition with raw
`PanResponder`.

One addition worth flagging for the design agent specifically: **React
Compiler is already enabled** (`experiments.reactCompiler: true` in the old
`app.json` — carry this forward). It auto-memoizes components and values,
which changes the performance-rules calculus below: don't reach for manual
`useMemo`/`useCallback` as a first move anymore, the compiler already
handles the common cases. Reanimated's UI-thread animations are unaffected
by this either way (they never ran through JS re-renders to begin with).

## New addition — Error monitoring: `@sentry/react-native`

Nothing in the old app monitored crashes or errors in production — a real
gap for a rebuild that's supposed to ship polish; a UI that's "premium" but
silently crashing for 2% of users with no visibility is a worse outcome than
before. Use `@sentry/react-native` directly (**not** the `sentry-expo`
package — deprecated since SDK 50, unmaintained). It works with EAS out of
the box: de-minified stack traces via EAS-uploaded source maps, and as of
2026 every event is auto-enriched with OTA-update context (update id,
channel, runtime version) with no extra setup — directly useful here since
this app will ship EAS Updates between store releases.

Setup cost: low — `npx @sentry/wizard@latest -i reactNative`, then wire the
EAS Build hook that uploads source maps. Budget it into scaffolding, not as
a Phase-6-style afterthought this time.

## New addition — Testing strategy

The old app shipped with **zero automated tests** (ESLint+TypeScript clean
was the only verification gate, per its own Phase 0 roadmap entry) — this
was a defensible bet for a scaffold-and-learn first pass, but not for a
deliberate rebuild. What's realistic for a small team, per current guidance,
is a pyramid, not full coverage everywhere:

- **Unit + component (~70–80% of test count): Jest + React Native Testing
  Library.** Cover `lib/data/adapters.ts`-equivalent mapping functions (pure,
  high-value, cheap to test), the API client's error-normalization path
  (`NormalizedApiError` shape — this is exactly the kind of contract code
  that silently drifts and breaks every screen at once if it does), and any
  non-trivial form-validation logic. Skip snapshot-testing whole screens —
  low signal, high maintenance cost.
- **E2E (a small number of critical-path tests): Maestro, not Detox.**
  Maestro's YAML-based flows are fast to write and maintain and have
  built-in flake-tolerant retries — the right fit for a small team that
  needs "does login → dashboard → join-a-class still work" covered, not a
  full gray-box native test harness. Detox is more powerful (JS-thread
  synchronization eliminates a class of timing flakiness) but is
  meaningfully more setup and maintenance overhead than this team's size
  justifies; revisit only if Maestro's tolerance-based retries prove too
  loose for a specific flow that keeps regressing.
- Explicitly **not** doing: full E2E coverage of all 4 portals, visual
  regression testing. Both are real tools but disproportionate to team size
  right now — the same "don't build machinery before the cost is real"
  judgment the old ARCHITECTURE.md applied to a shared theme package.

## Type safety, lint, format

- **TypeScript strict mode** (`tsconfig.json` → `expo/tsconfig.base` +
  `"strict": true`) — keep. Every API call site gets a real response type
  mirrored from `API-CONTRACT.md`, never `any`.
- **ESLint** (`eslint-config-expo` flat config) — keep, it's current.
- **Prettier + `prettier-plugin-tailwindcss` — add.** The old repo had no
  formatter configured at all (ESLint was doing double duty). For a
  className-heavy NativeWind codebase, the Tailwind class-sorting plugin is
  cheap to add and keeps diffs clean across a team. Add a `format` script
  and a pre-commit hook (`lint-staged` + `husky`, or whatever the team
  already uses on `nepal-lms-frontend` — mirror it rather than pick a new
  one).

## Folder structure (source of truth: `CODING-STANDARDS.md` in this folder)

Kept from the old app, because it was already right, not because it's
familiar — file-based routing under `src/app/(role)/`, a thin `src/lib/`
split into `api/`, `auth/`, `data/`, feature components under
`src/components/`. See `CODING-STANDARDS.md` for the full breakdown and the
naming/state-management rules.

## Scaffolding checklist

Run these in order when starting the fresh project. This assumes the old
`nepal-lms-mobile` directory is deleted first, per the brief — nothing here
copies old files forward except by deliberate re-typing against
`API-CONTRACT.md` and `CODING-STANDARDS.md`.

1. **Init.**
   ```
   npx create-expo-app@latest nepal-lms-mobile --template blank-typescript
   ```
   (Not `tabs` or another starter template — the route structure comes from
   `CODING-STANDARDS.md`, not a template's opinion.)

2. **Confirm the SDK.** Check `package.json` lands on Expo `~57.x`,
   `react-native` `0.86.x`, `react` `19.2.x`. If `create-expo-app` has moved
   past SDK 57 by the time this runs, re-verify against this doc's reasoning
   before accepting a newer default — the reasoning here was checked against
   SDK 57 specifically.

3. **Install the kept core stack:**
   ```
   npx expo install expo-router expo-secure-store expo-image expo-notifications \
     expo-splash-screen expo-status-bar expo-system-ui expo-constants \
     expo-linking expo-web-browser expo-document-picker expo-image-picker \
     react-native-gesture-handler react-native-reanimated react-native-screens \
     react-native-safe-area-context react-native-svg
   npm install @tanstack/react-query zustand react-hook-form @hookform/resolvers zod \
     @shopify/flash-list @expo/vector-icons
   ```

4. **Install the new additions:**
   ```
   npx @sentry/wizard@latest -i reactNative
   npm install --save-dev jest jest-expo @testing-library/react-native @testing-library/jest-native
   npm install --save-dev prettier prettier-plugin-tailwindcss
   ```
   Maestro installs separately as a CLI (not an npm dependency) — see
   `maestro.dev` install docs; add `.maestro/` flow files at the repo root.

5. **Styling wiring, in order:**
   - `npm install nativewind tailwindcss`
   - `npx tailwindcss init` → point `content` at
     `./src/app/**/*.{js,jsx,ts,tsx}`, `./src/components/**/*.{js,jsx,ts,tsx}`
   - Add `nativewind/preset` to `presets`.
   - **Wait for `DESIGN-SYSTEM.md` to exist before filling in
     `theme.extend`** — transcribe its tokens per the "Token wiring" section
     above rather than inventing placeholder values that then have to be
     redone.
   - `babel.config.js`: add `nativewind/babel` preset (standard v4 setup).
   - Create `nativewind-env.d.ts` (`/// <reference types="nativewind/types" />`).

6. **Key config files to (re)create, not copy verbatim:**
   - `app.json` — new `slug`/`scheme`/`bundleIdentifier` if this is a fresh
     app registration; otherwise match the old app's identifiers exactly if
     it's replacing the same store listing. Carry forward
     `experiments.typedRoutes: true` and `experiments.reactCompiler: true` —
     both are still current and load-bearing for the conventions in
     `CODING-STANDARDS.md`. Re-add the `expo-notifications` and
     `expo-splash-screen` config plugins once the design agent has real
     icon/splash art (the old app shipped with Expo's placeholder — don't
     repeat that into a second app).
   - `tsconfig.json` — `"extends": "expo/tsconfig.base"`, `"strict": true`,
     `@/*` → `./src/*` path alias (matches `nepal-lms-frontend`'s own `@/`
     convention — keep the cross-repo consistency).
   - `eslint.config.js` — `eslint-config-expo/flat`.
   - `.env` / `.env.example` — `EXPO_PUBLIC_API_BASE_URL`, same convention as
     the old app (`EXPO_PUBLIC_`-prefixed vars are build-time-inlined and
     public by construction — nothing secret goes here; the API's own auth
     is the actual security boundary, not URL secrecy).
   - `src/constants/config.ts` — re-create `API_BASE_URL` and
     `IMAGE_PLACEHOLDER_BLURHASH` exports; see `API-CONTRACT.md`'s note on
     the media-URL-prefixing gotcha for why `API_BASE_URL` has to be
     imported anywhere a relative media path is rendered.

7. **Sanity check before writing a single screen:** `expo export` (web
   bundle) succeeds, `npx tsc --noEmit` is clean, `npx eslint .` is clean,
   `npx jest` runs (even with zero tests) — same bar the old app's Phase 0
   set, now with the testing tool actually wired from day one instead of
   never.
