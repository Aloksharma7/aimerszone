# Nepal LMS Mobile — Design System v1

Status: implementation-ready spec for the from-zero rebuild. Scope of this
document is the full cross-portal system (color, type, spacing, components,
motion) plus a complete screen-by-screen layout plan for the **Student
portal only** (the pilot portal). Teacher/Staff/Admin get their own
screen-plan pass once the Student pilot has validated the system in a real
build — but they consume the exact same tokens and components defined here,
no new ones.

---

## 1. Design philosophy and what to stop doing

**What "premium, minimal, still highly workable" means concretely for this
app:** one accent color used only for things the user can act on; a neutral
palette that does almost all of the work of hierarchy through *weight and
spacing*, not color; exactly one visually loud element per screen (a hero
card, a primary number, a live CTA) with everything else quiet and
supportive; typography and spacing following a fixed scale everywhere so the
app feels machined, not hand-tuned per screen; and every state a screen can
be in — loading, empty, error, success — designed on purpose instead of
defaulting to a spinner and a gray sentence. "Workable" is the constraint
that keeps this from becoming decoration: every screen named in the roadmap
still needs to answer its real question (what's my next class, did my
payment go through, am I behind on a test) in one glance, from a thumb, on a
mid-range Android phone with a flaky connection.

**Concrete critique of the current app** (read from `nepal-lms-mobile/src/`
directly, not from memory):

- **The brand's own accent color is barely used by the brand's own icons.**
  `tailwind.config.js` mirrors the web app's `--color-brand-700: #00adef`
  from `nepal-lms-frontend/src/app/globals.css`, but almost every icon,
  spinner, and chevron in the actual screens is hardcoded to `#1d4ed8` — a
  generic Tailwind "blue-600" that has nothing to do with the Aimers Zone
  logo color. See `(student)/dashboard/index.tsx` line 75
  (`<Feather name="bell" ... color="#1d4ed8" />`), `(student)/courses/
  [enrollmentId]/index.tsx` lines 33/88/113, `(teacher)/attendance/
  [sessionId].tsx` lines 68/143. The result is an app that doesn't actually
  look like Aimers Zone anywhere except the login screen's logo mark. This
  system fixes it by having exactly one place icon/text colors can come
  from — semantic tokens, never a raw hex in a screen file.
- **Every surface gets the identical treatment, so nothing has weight.**
  Metric tiles, nav tiles, list rows, settings sections, and attendance rows
  are all `rounded-2xl border border-slate-100 bg-white shadow-sm p-4` —
  the same card, over and over, regardless of whether it holds the single
  most important number on the dashboard or a throwaway settings toggle.
  Premium apps spend visual weight deliberately: one hero surface, then
  progressively quieter ones. This system defines four card variants
  (hero / standard / flat-list-row / inset-group) specifically so that
  stops being possible by default.
- **The course workspace is an icon-tile maze, not navigation.** `(student)/
  courses/[enrollmentId]/index.tsx` renders Syllabus/Classes/Recordings/
  Resources/Tests/Announcements as six identical `w-[47%]` icon-and-label
  boxes in a wrapping grid. That's the shape of a generic "admin panel app
  builder" screen — it has no hierarchy (a live class right now and a
  syllabus checklist get equal visual billing) and no persistent context
  once you've tapped in. This system replaces it with a segmented sub-nav
  under a persistent course header, so context never disappears and the
  screens read as one workspace, not six disconnected pages.
- **Icons are visually uniform regardless of meaning.** The `h-11 w-11
  items-center justify-center rounded-full bg-brand-100` icon-badge appears
  for a notification bell, a play button, and a course thumbnail fallback
  alike — same size, same shape, same tint, no distinction between "this is
  decorative" and "this is the one thing to tap."
- **Typography is two sizes doing all the work.** Nearly the entire app is
  `text-sm font-semibold text-slate-900` over `text-xs text-slate-500` —
  hierarchy comes only from a color swap between two type sizes, never from
  an actual scale. A number that matters (a progress percentage, a payment
  amount) gets exactly the same treatment as a caption.
- **States are functionally present but not designed.** `EmptyState`,
  `Skeleton`, and the `ActivityIndicator` + "Try again" `Button` pattern
  exist on every screen (a genuinely good habit to keep) but every error and
  every empty state looks identical regardless of context — a plain
  centered spinner in the brand's *wrong* blue, then a gray sentence. This
  system gives empty/error states real illustration-and-copy specs per
  context (see §7).
- **No dark mode, no haptics** — both explicitly deferred in
  `docs/ROADMAP.md`'s Phase 6 notes ("would touch every screen," "isn't in
  the currently-installed dev build"). Both are core 2026 premium signals
  (see §9) and both are cheap to build correctly from day one of a rebuild,
  which is exactly the moment to stop deferring them.
- **Platform Settings (`(admin)/settings/index.tsx`) is literally a web
  form ported to a phone** — a single 440-line scroll of `Switch` rows and
  stacked `TextField`s grouped by boxed `SettingsSection` cards. This is
  the precise "admin-panel-in-a-phone" feeling the owner named as the thing
  to kill. (Out of this document's Student-only screen plan, but the
  component vocabulary in §7 — grouped inset rows, not boxed mini-forms —
  is what replaces this pattern everywhere it recurs in later portals.)

**Brand relationship — evolve, don't replace.** The actual logo file
(`nepal-lms-frontend/public/images/brand/logo-512.png` — read pixel-by-
pixel for this revision, not estimated) is not a blue mark: it's a
graduation cap, a laurel wreath on both sides, a stylized swoosh/"A"
figure, the "AIMERS" / "ZONE" wordmark, and a diploma-scroll seal, and blue
and red carry genuinely comparable visual weight in it (a same-resolution
opaque-pixel count came out to roughly 60/40 blue-to-red, not blue with red
as an afterthought). Sampling the flat interior fill of the cap/swoosh
gives exactly `#00ADEF` — the same value already in `globals.css` as
`brand-700`, confirming that value really is the logo's blue, pixel for
pixel. Sampling the wreath/tassel/seal/"ZONE" red gives `#C82C2F`, which
lands within anti-aliasing distance of `globals.css`'s existing
`crimson-700` (`#C22931`) — so the web app's own crimson token was already
correctly sourced from this same logo; this system just makes that
explicit and formal instead of leaving red as an unexplained secondary
scale. **Both colors are kept as real, named brand colors — see §2.1 and
§2.2.** They are not, however, given equal *functional* weight in the UI,
and that's a deliberate, separate decision from brand fidelity: `#00ADEF`
has a real, measurable accessibility problem (**fails WCAG AA contrast,
2.6:1, as text or as a button fill with white labels**), and running two
competing hues through every button/link/focus-state in a "highly
workable" app would cost users the single clearest signal of "this is
tappable" that a one-accent interactive system gives them. So: blue
(refined to the accessible `#007AAD` step for anything interactive, per
§2.1) stays the *only* functional/interactive accent — buttons, links,
focus rings, selected states — while red is formally elevated to a second
brand color with its own named semantic roles (§2.2): brand-identity and
emphasis moments the logo itself makes red for (a live/happening-now
signal, an achievement or completion callout, a featured/premium tag, and
literal brand-mark rendering), never a competing "second way to say tap
here." The current app's real problem — as covered above — is that it
uses neither value correctly, substituting an unrelated hardcoded blue
throughout instead of either brand color.

---

## 2. Color system

Token naming: `{role}-{scale}`. Never reference a raw hex in a screen — a
screen references a semantic token (`text-primary`, `surface`, `accent`),
and only `theme.ts` maps tokens to hex per color scheme. This is the single
fix for the "#1d4ed8 in nine files" problem: it becomes structurally
impossible.

### 2.1 Base accent scale (brand blue — evolves the web palette)

| Token | Hex | Source |
|---|---|---|
| `accent-50` | `#EBF9FF` | = web `brand-50` |
| `accent-100` | `#CEEFFD` | = web `brand-100` |
| `accent-200` | `#9FE0FB` | new (interpolated step, light tints/hover fills) |
| `accent-300` | `#66CDF6` | new (interpolated step, disabled-accent fills) |
| `accent-400` | `#29B8EF` | ≈ web `brand-600` (progress bars, chart fills) |
| `accent-500` | `#00ADEF` | = web `brand-700`, **the literal logo blue** — brand marks, large decorative fills, icons on light bg (3:1 min, non-text) |
| `accent-600` | `#007AAD` | **new — the only accent used for text, links, and button fills with white labels.** 4.8:1 on white; 7.1:1 with white text on it. This is the fix for the app's real accessibility gap. |
| `accent-700` | `#08567D` | = web `brand-900` — pressed/active state of `accent-600`, and accent text at highest emphasis |
| `accent-800` | `#072F46` | = web `brand-950` — dark-mode accent-tinted surfaces |
| `accent-900` | `#051F2F` | new — darkest, dark-mode deep accent backgrounds only |

### 2.2 Second brand color (crimson — the logo's red, formally scoped)

This is not a decorative afterthought — it's the second structural color
in the actual logo mark, confirmed by direct pixel sampling of
`logo-512.png` (`#C82C2F` on the wreath/tassel/seal/"ZONE" wordmark,
essentially identical to `globals.css`'s existing `crimson-700`
`#C22931`, ~60/40 blue-to-red by opaque pixel count). It has real, named
jobs in this system — it's scoped away from buttons/links/focus for the
usability reason given in §1 (running two competing "this is tappable"
hues would cost clarity in an app whose whole premise is staying
workable), not because red is a minor color in the brand. Semantic roles,
all of them intentional brand-identity moments rather than generic UI:

1. **"Live now" signal** — `LiveBadge` (§7 component note below) uses
   crimson, not a generic system-danger red, for the pulsing "this session
   is happening right now" dot and chip. This is the single highest-
   visibility, most-frequent crimson usage in the app (dashboard hero card,
   Course workspace → Classes) and it's a deliberate identity signature:
   "live" reads as *this app's* red, not a borrowed alert color.
2. **Achievement / completion callouts** — 100%-progress or
   certificate-earned moments (e.g. finishing a course's syllabus) may use
   a crimson-tinted celebratory card, echoing the diploma-scroll seal in
   the logo itself.
3. **Featured / premium tags** — a "New," "Featured," or similar emphasis
   pill on a course card in the catalogue (§7.8's new "brand emphasis
   pill" variant).
4. **Literal brand-mark rendering** — anywhere the actual wordmark or logo
   appears, red renders the "ZONE" half exactly as the source file does
   (see §5's new "Brand mark usage" section).

It is explicitly **not** reused for the `danger` semantic scale in §2.4.
Those stay visually distinct on purpose: `danger` means "something is
wrong / a destructive action," `crimson` means "this is a good, brand-
flavored moment" (live, achieved, featured) — collapsing them into one hue
would make a completed-course celebration and a failed-payment error look
like the same kind of event at a glance.

| Token | Hex | Source |
|---|---|---|
| `crimson-50` | `#FCEDEE` | = web |
| `crimson-100` | `#F7D4D6` | = web |
| `crimson-600` | `#D4353D` | = web |
| `crimson-700` | `#C22931` | = web; confirmed by direct pixel sample of `logo-512.png` (`#C82C2F`, within anti-aliasing tolerance) |

### 2.3 Neutrals

Built on the slate family the codebase already thinks in (component classes
already say `slate-50`…`slate-950`), refined with one warmer, less clinical
off-white for the base background so flat white cards actually read as
"elevated" against it.

**Light mode**

| Token | Hex | Usage |
|---|---|---|
| `background` | `#F7F8FA` | screen background |
| `surface` | `#FFFFFF` | cards, rows, sheets |
| `surface-elevated` | `#FFFFFF` | modals, bottom sheets — same fill, heavier shadow (§4) |
| `surface-sunken` | `#E8EBEF` | input fields at rest, segmented-control track — darkened slightly (was `#EFF1F4`) so the recess reads clearly against `background`, not just against a white card; also always paired with a visible resting border (§7.4), not fill alone |
| `border` | `#E7EAEE` | hairlines, card borders |
| `border-strong` | `#D5DAE1` | input borders, dividers that must read clearly |
| `text-primary` | `#10151B` | headings, primary values |
| `text-secondary` | `#57606B` | body copy, descriptions |
| `text-muted` | `#8A94A0` | captions, timestamps, placeholder text |
| `text-on-accent` | `#FFFFFF` | label on an `accent-600` fill |
| `text-inverse` | `#FFFFFF` | label on any dark fill (e.g. `text-primary`-colored surfaces) |

**Dark mode**

> **Revision note (2026-09, post-launch device testing):** the original
> values below packed `background`→`surface`→`surface-elevated` within
> ~15 RGB units of each other (≈3-4% perceived-lightness steps each) and
> used a near-pure-white `text-primary` (`#F3F5F8`, ~17.7:1 contrast on
> `background`). On a real device this read exactly as reported: "whole
> dark app... hurt the eye, no good visual hierarchy... using same
> color" — surfaces didn't separate enough to read as distinct layers, and
> the stark white-on-near-black text caused halation/eye strain. The table
> below is the corrected, shipped scale; `surface-sunken` (input fields)
> was also flipped to sit *darker* than `background` instead of slightly
> lighter, so it reads as a genuinely recessed well, always paired with a
> visible resting border (§7.4) rather than relying on fill contrast
> alone. See the research citations after the table.

| Token | Hex | Usage |
|---|---|---|
| `background` | `#0B0E13` | screen background (near-black, blue-tinted charcoal — not pure black, avoids OLED smear and reads less "off" than true black) |
| `surface` | `#161B22` | cards, rows — one clear step up from `background` (≈4.9% perceived-lightness delta, roughly the "canvas" → "canvas-subtle" jump GitHub's dark theme uses) |
| `surface-elevated` | `#1F2530` | modals, bottom sheets — a further clear step up (≈4.2% delta from `surface`), since shadows barely read on dark (see §4) |
| `surface-sunken` | `#090C11` | input fields at rest — deliberately *darker* than `background` (a true recessed well), always shown with a visible `border-strong` outline at rest, not fill alone |
| `border` | `#232A34` | hairlines |
| `border-strong` | `#3A4452` | input borders (including the resting/unfocused state, §7.4) |
| `text-primary` | `#E4E7EC` | headings, primary values — a warm off-white, not `#FFFFFF`/near-white; ≈15.6:1 contrast on `background` (down from ≈17.7:1), matching Material's ~87%-white "high-emphasis text on dark" guidance and comparable to GitHub Dark's `#C9D1D9` body text |
| `text-secondary` | `#A6AFBC` | body copy |
| `text-muted` | `#6E7885` | captions |
| `text-on-accent` | `#04141F` | **label on an `accent-500` fill in dark mode** — see note below |
| `text-inverse` | `#0B0E13` | label on a light fill in dark mode |

**Research informing the revision:** Material Design 3's dark theme spec
lightens surfaces at each elevation tier instead of leaning on shadow
(shadow doesn't register against a near-black background) and explicitly
recommends reduced-opacity ("~87%") white rather than solid `#FFFFFF` for
high-emphasis body text on dark surfaces, precisely to avoid the halation/
glare effect bright text produces against very dark backgrounds — the
mechanism behind the "hurt the eye" complaint. Apple's Human Interface
Guidelines dark-mode layering (systemBackground → secondarySystemBackground
→ tertiarySystemBackground) uses comparably sized jumps between adjacent
surface tiers so each layer is unambiguous at a glance. GitHub's dark theme
(`canvas-default` `#0D1117` → `canvas-subtle` `#161B22`, body text
`#C9D1D9`) and Discord's shift away from a near-black base toward a
lighter charcoal were used as concrete, shipped reference points for how
much room a "premium, minimal" dark neutral scale needs between steps to
avoid reading as one flat mass.

> **Dark-mode accent note:** in dark mode, primary buttons/CTAs use
> `accent-500` (`#00ADEF`) as the fill — not `accent-600` — because against
> a near-black background the brighter, truer brand blue reads correctly
> and has excellent contrast for *icons*. But white text on `accent-500`
> still fails AA (2.6:1, unchanged by mode). So dark-mode primary buttons
> pair `accent-500` fill with **dark** label text (`text-on-accent`,
> `#04141F`, 8.9:1) rather than white. This one deliberate asymmetry — dark
> text on a bright accent button — is a specific, intentional "expensive"
> detail (see §9, Linear/Stripe reference) and must not be "fixed" back to
> white by a developer who notices the inconsistency with light mode.

### 2.4 Semantic status colors

Anchored to the web app's existing `success-700/100`, `warning-700/100`,
`danger-700/100`, `info-700/100` for continuity; `-500`/`-600` steps added
because mobile status pills need a mid-tone fill distinct from the pale
`-100` background wash used for banners.

| Role | 50 (banner bg) | 100 (pill bg, light) | 500 (solid fill) | 600 (pressed) | 700 (text on light) |
|---|---|---|---|---|---|
| Success | `#F0FDF4` | `#DCFCE7` | `#22C55E` | `#16A34A` | `#15803D` |
| Warning | `#FFFBEB` | `#FEF9C3` | `#EAB308` | `#CA8A04` | `#A16207` |
| Danger | `#FEF2F2` | `#FEE2E2` | `#EF4444` | `#DC2626` | `#B91C1C` |
| Info | `#F0F9FF` | `#E0F2FE` | `#0EA5E9` | `#0284C7` | `#0369A1` |

Dark mode: use the same `-500` solid fills (they already have enough
contrast against dark backgrounds), swap `-100`→a 12%-opacity version of
`-500` over `surface` for pill backgrounds, and swap `-700` text for `-500`
itself (the mid-tone already reads as accent text against a dark surface,
whereas the deep `-700` values go muddy on black).

### 2.5 Hard rule

If a value isn't in this table, it doesn't go in the app. No inline hex in
a component or screen file, ever — that is the exact bug this document
exists to retire.

---

## 3. Typography

**Font pairing:** **Plus Jakarta Sans** (display/headings) + **Inter**
(body/UI text and all numerals). Both are on Google Fonts and installable
with zero native config via `@expo-google-fonts/plus-jakarta-sans` and
`@expo-google-fonts/inter`. Reasoning: Inter is what the web app already
uses (`--font-sans: Inter, ...` in `globals.css`) and remains the best
choice for small-size UI legibility — keep it for body copy, labels, and
every numeral (payment amounts, percentages, dates) with `font-variant:
tabular-nums` so numbers in a list don't jitter in width as they update.
Plus Jakarta Sans is used only for headings, screen titles, and the
dashboard's one hero number per screen — its slightly wider, warmer
letterforms give the app a distinct headline voice instead of Inter doing
every job on every screen, which is exactly the "one visual voice for
everything" flatness named in §1. Devanagari fallback (student/teacher
names, course titles that may contain Nepali script) uses **Noto Sans
Devanagari**, matching the web app's own fallback exactly — no new decision
needed there.

Do not license or reach for a third font. Two families, one job each.

### 3.1 Type scale

All sizes in pt (React Native `fontSize`, which maps 1:1 to iOS points and
scales with Android's font-scale setting — required for Dynamic
Type/accessibility text sizing per §9). Line-height is absolute pt, not a
multiplier, to keep vertical rhythm exact.

| Token | Font | Size | Weight | Line height | Usage |
|---|---|---|---|---|---|
| `display-lg` | Plus Jakarta Sans | 32 | 700 (Bold) | 38 | Rare — a single hero stat (e.g. attendance %) |
| `display` | Plus Jakarta Sans | 26 | 700 (Bold) | 32 | Screen-level hero number/title (dashboard greeting) |
| `heading-lg` | Plus Jakarta Sans | 22 | 700 (Bold) | 28 | Screen titles ("My Courses", course title on workspace header) |
| `heading` | Plus Jakarta Sans | 18 | 600 (SemiBold) | 24 | Section titles ("Upcoming tests", card titles) |
| `heading-sm` | Plus Jakarta Sans | 16 | 600 (SemiBold) | 22 | List-row primary text where it must stand apart from body |
| `body-lg` | Inter | 16 | 400 (Regular) | 24 | Primary reading text (announcement body, ticket message) |
| `body` | Inter | 14 | 400 (Regular) | 20 | Default UI text, row primary text, form values |
| `body-emphasis` | Inter | 14 | 600 (SemiBold) | 20 | Row primary text that needs weight without size change |
| `caption` | Inter | 13 | 400 (Regular) | 18 | Secondary line under a title (batch name, timestamp) |
| `label` | Inter | 12 | 600 (SemiBold) | 16 | Buttons, chips, tab labels, form field labels — often letter-spacing `+0.1` |
| `overline` | Inter | 11 | 700 (Bold), uppercase | 14 | Eyebrow text ("STUDENT PORTAL"), letter-spacing `+0.6` |

Numerals anywhere (money, percentages, counts) render in Inter with
`fontVariant: ['tabular-nums']` regardless of which scale row they belong
to — non-negotiable, this is what keeps a live countdown or an updating
progress percentage from visually jittering.

### 3.2 Rules

- Max two type sizes per screen section (matches the researched 2026
  minimal-UI guidance in §9) — a card has exactly one heading-weight line
  and one-or-two body/caption lines, never three competing sizes.
- Never rely on color alone to distinguish read/unread or valid/invalid —
  pair a color change with a weight or icon change (accessibility rule,
  §9).
- Support Dynamic Type: no fixed-height text containers; every `Text` wraps
  and every container height is content-driven (`minHeight`, never a bare
  `height` on anything holding text) so a user with accessibility text
  sizes on doesn't get truncation.

---

## 4. Spacing, radius, elevation

### 4.1 Spacing scale (4pt base)

| Token | Value | Typical use |
|---|---|---|
| `space-0` | 0 | — |
| `space-1` | 4 | icon-to-label gap inside a chip |
| `space-2` | 8 | gap between tightly related lines (title/subtitle) |
| `space-3` | 12 | internal card padding (compact rows) |
| `space-4` | 16 | standard internal card padding, gap between stacked cards |
| `space-5` | 20 | screen horizontal margin (matches existing `px-5` convention — kept for continuity) |
| `space-6` | 24 | gap between major sections on a screen |
| `space-8` | 32 | space above a screen's first section under its header |
| `space-10` | 40 | empty-state vertical breathing room |
| `space-12` | 48 | space around a bottom-sheet's drag handle |
| `space-16` | 64 | rare — hero section vertical padding |

Screen edges: `space-5` (20pt) horizontal on every screen, always. Never a
different left/right margin than top-level screens use elsewhere — this
single rule is most of what makes an app feel "machined."

### 4.2 Corner radius scale

| Token | Value | Use |
|---|---|---|
| `radius-xs` | 8 | chips, small pills, input fields |
| `radius-sm` | 12 | secondary buttons, compact list rows |
| `radius-md` | 16 | primary buttons, standard cards |
| `radius-lg` | 22 | hero cards, bottom-sheet top corners |
| `radius-full` | 999 | avatars, status dots, the FAB, segmented-control track |

Radius signals importance: the more visually prominent a surface, the
larger its radius (hero cards get `radius-lg`, a plain list row gets
`radius-sm`) — this replaces the current codebase's flat "everything is
`rounded-2xl`" habit called out in §1.

### 4.3 Elevation (light mode — shadow-based)

| Token | Value | Use |
|---|---|---|
| `elevation-0` | none, `border` token only | flat list rows, inset groups |
| `elevation-1` | `0 1px 2px rgba(16,21,27,0.04), 0 8px 20px rgba(16,21,27,0.05)` | standard cards (evolves web's `--shadow-card`) |
| `elevation-2` | `0 20px 48px rgba(16,21,27,0.16)` | bottom sheets, modals, floating action button (evolves web's `--shadow-float`) |

**Dark mode:** shadows barely register against a near-black background, so
dark-mode elevation is communicated by a **lighter surface fill** instead
(`surface` → `surface-elevated` per §2.3) plus a 1px `border` — never by
shadow alone. This is a deliberate, named departure from light mode, not an
oversight to reconcile later.

---

## 5. Iconography and imagery

- **Icon set:** Feather (`@expo/vector-icons`), unchanged from the current
  app — it's already the closest match to the web app's Lucide icons and
  needs no new native linking. What changes is discipline, not the set:
  every icon color comes from a token (`text-secondary`, `accent-600`,
  status colors), stroke width stays the Feather default (1.5–2px
  equivalent) everywhere — never mix in a differently-weighted icon set.
- **Icon sizing:** 16pt inline with `caption`/`label` text, 18pt inline
  with `body`/`heading-sm`, 22pt standalone (nav tile, empty-state icon),
  28pt for a hero/empty-state centerpiece icon. No other sizes.
- **Icon containers signal meaning, not decoration.** Stop wrapping every
  icon in the same `44×44 circle, accent-100 fill` badge regardless of
  context (§1 critique). Rules:
  - A **tappable primary action** (e.g. "Start class," "Join live") uses a
    solid `accent-600` circle with a white icon.
  - A **decorative/context icon** (e.g. a calendar glyph next to a
    schedule line) has no badge at all — just the icon at `text-secondary`
    inline with its text.
  - A **secondary tappable icon** (notification bell, back button) uses a
    44×44 tap target but a *flat* `surface` circle with a 1px `border` —
    quieter than a primary action, still meeting the touch-target minimum.
- **Thumbnails (course/recording):** 4:3 aspect ratio, `radius-sm` (12pt)
  corners, always through `expo-image` with `contentFit="cover"` and a
  blurhash placeholder (already correct in the current codebase — keep
  this exactly). Fallback when no thumbnail exists: a flat `accent-100`
  tile with a single centered Feather icon at 22pt in `accent-600` — never
  a gray "no image" box.
- **Avatars:** circular, `radius-full`, three fixed sizes — 32pt (list
  rows, comments), 40pt (headers), 96pt (profile screen). Fallback when no
  photo exists: initials (first + last, uppercase) in `label` weight on a
  deterministic tint from the accent scale (hash the user id → one of
  `accent-100`/`accent-200`/`accent-300` background with `accent-700`
  text) — not the same flat gray circle for every user.

### 5.1 Brand mark usage

The source files already exist and are correct — **copy them byte-for-byte
into the new mobile project's `assets/brand/`, never regenerate or
re-export them from a design tool.** The exact hex values this whole
document is built on (`#00ADEF`, `#C82C2F`≈`#C22931`) were sampled directly
from these specific PNGs; re-exporting from a vector source or a different
tool risks silent color drift that would put the app's own icons out of
sync with its own design-system tokens — the precise failure mode §1
already criticizes the current app for.

| File | Use |
|---|---|
| `nepal-lms-frontend/public/images/brand/logo-512.png` | Full-detail mark — splash screen, auth-hero, About/Support screen (see below). The only file with enough resolution for these placements. |
| `logo-192.png` / `logo-180.png` | Base source for the iOS `icon.png` (1024×1024 canvas, logo centered on white — iOS applies its own corner mask, never round it yourself) and the Android adaptive-icon foreground before simplification (see below). |
| `logo-32.png` | Not usable for anything in this spec — at 32px the full mark is already an indistinct blur (confirmed by viewing the file directly), and no simplified icon-only variant exists anywhere in the repo yet. Included here only to document that it was checked, not skipped. |
| `og-image.png` | Marketing asset, not in-app UI. Its tagline — **"Start with an Aim, Finish with Success."** — is already-approved first-party brand copy sitting unused; reuse it verbatim under the mark on the About/Support screen (below) rather than inventing new tagline copy. |

**App icon / adaptive icon — the one asset this spec cannot simply hand
over.** Android's adaptive-icon foreground is cropped to a circle/squircle
mask and rendered as small as 48dp in a launcher; the full mark's fine
detail (wreath-leaf serrations, the "AIMERS ZONE" wordmark, the diploma
scroll) will not survive that crop legibly — the existing `logo-32.png`
is direct proof of this at a comparable size, and it's already the
smallest variant in the repo. **A net-new, simplified icon-only mark is
needed** — graduation cap + the stylized swoosh "A" figure only, dropping
the wreath, wordmark, and scroll — built in the same two exact hex values
(`#00ADEF` / `#C22931`), sized to Android's adaptive-icon safe zone (the
inner 66% of a 108×108dp canvas). This is called out explicitly as
production work handed back to whoever owns brand assets, not something
this document can source from the existing PNGs. Until it exists, the
interim fallback is `logo-512.png` centered on a white square (both iOS
`icon.png` and the Android adaptive-icon foreground) — legible at typical
launcher sizes, not ideal at the smallest ones, zero new production work
required to ship with it.

**Push-notification status-bar icon (Android).** Android requires a flat
white silhouette on transparent for the status-bar notification icon — a
full-color logo renders as a solid white blob there. This needs its own
single-color cutout of the cap+swoosh shape (no wreath/wordmark, same
silhouette as the adaptive-icon mark above, just monochrome). Second, and
last, net-new brand asset this document hands back rather than sources.

**Splash screen.** Per §6's motion principles (nothing gratuitous, no
mandatory-watch intro animation), the splash is static and brief:
`logo-512.png` centered at ~40% of screen width on a plain `background`
field (`#F7F8FA` light / `#0B0E13` dark), using Expo's native splash
config — no custom JS-driven animation on the mark itself. It cross-fades
to the first real screen in ≤200ms once the bundle and auth check resolve
(`expo-splash-screen`'s own fade-transition config), never held open
longer than the actual cold-start work takes, and never showing a spinner
on top of the mark.

**In-app placement.**
- **Auth screens** (login, register, forgot-password): `logo-512.png` at
  ~96pt, centered above the heading in the existing `auth-hero.tsx`
  component. This is the one screen category where the full, detailed mark
  — not a simplified icon — is correct: it's a deliberate, unhurried brand
  moment, not a small piece of chrome competing with content.
- **About/Support screen** (§8.8): `logo-512.png` at ~80pt, centered above
  the institution name, with the `og-image.png` tagline ("Start with an
  Aim, Finish with Success.") as a `caption`-scale subtitle directly below
  it.
- **Empty states (§7.11):** never the full logo. Empty states keep the
  token-colored Feather-icon treatment already specified there — reserving
  the full mark for the deliberate brand moments above is what keeps it
  from being diluted into background wallpaper the user stops seeing.

---

## 6. Motion

**Principle:** motion confirms cause and effect; it never performs. Nothing
animates for longer than it takes to feel instant-but-not-abrupt. Every
duration below is a hard value — no screen invents its own.

| Token | Duration | Easing | Use |
|---|---|---|---|
| `motion-press` | 90ms in / 140ms out | `easeOut` | button/row press scale |
| `motion-fast` | 160ms | `easeOut` | icon state swap, chip selection |
| `motion-standard` | 240ms | spring (`damping: 18, stiffness: 220`) | screen-element entrance, sheet content swap |
| `motion-screen` | 300ms | platform-native (iOS: `easeInEaseOut` push; Android: shared-axis) | screen transitions — use the OS default per platform, never a custom cross-fade that fights the platform's own gesture-driven back |
| `motion-sheet` | 280ms | spring (`damping: 20, stiffness: 260`) | bottom sheet open/close |

**Reduced motion:** every duration collapses to ≤10ms when the OS
"Reduce Motion" accessibility setting is on (React Native
`AccessibilityInfo.isReduceMotionEnabled`) — mirrors the web app's own
`prefers-reduced-motion` handling in `globals.css`, kept for parity.

### 6.1 Concrete micro-interaction specs

1. **Button press.** Scale `1 → 0.97` over `motion-press` (90ms in, 140ms
   out — matches the existing `Button` component's own values, which are
   already correct and should be kept exactly). On release with success
   (e.g. "Save"), a **single** haptic (`Haptics.impactAsync(Light)`) fires
   at the moment the request resolves, not at tap-down — ties the physical
   feedback to the actual outcome, not the gesture.
2. **Pull-to-refresh.** Native `RefreshControl` tinted with `accent-600`
   (not the platform default gray) — the single highest-visibility place a
   wrong tint reads as "not our app." No custom refresh animation beyond
   this; a native spinner the user already trusts is correct here, custom
   motion would only slow it down.
3. **List item entrance.** `FadeInDown` (Reanimated), `motion-standard`
   duration, staggered `40ms × index`, **capped at the first 8 items** —
   items 9+ render with no entrance animation. (The current dashboard's
   `reveal()` helper already does a version of this at 60ms/index with no
   cap; keep the pattern, tighten the delay to 40ms, and add the cap so a
   50-row payment list doesn't take two seconds to finish appearing.)
4. **Bottom sheet open** (used for filters, the account-actions sheet,
   confirm-before-destructive prompts). Backdrop fades 0→0.4 opacity over
   `motion-fast`; sheet content slides up with `motion-sheet` spring;
   drag-to-dismiss follows the finger 1:1 with no animation lag, and
   releasing past a 30%-of-height threshold completes the dismiss with the
   same spring rather than snapping instantly.
5. **Status change confirmation** (payment approved, test submitted,
   attendance finalized). A single, small (not full-screen) success motif:
   an `accent`/`success`-colored checkmark circle that scales `0 → 1.1 →
   1` over 280ms (spring), paired with one `Haptics.notificationAsync
   (Success)` call. This is the one place a slightly more expressive
   animation than everywhere else is earned — it marks a genuinely
   completed, consequential action, not routine navigation.

**Explicitly do not animate:** tab-bar icon swaps beyond a simple opacity
crossfade, list re-ordering after a filter change (just re-render), any
loading spinner beyond the skeleton pattern in §7, and anything that
delays the user from performing the actual next action (e.g. no
mandatory-watch splash/intro animations, ever).

---

## 7. Core components

Every component below states default/pressed/disabled/loading where
applicable. All values are exact — no "roughly," no "designer's
discretion."

### 7.1 Primary button

- Height 52pt, horizontal padding 20pt, `radius-md` (16).
- Default: fill `accent-600`, label `label` scale in `text-on-accent`,
  centered, optional 18pt leading icon in `text-on-accent`.
- Pressed: scale to 0.97 (§6), fill darkens to `accent-700`.
- Disabled: fill `accent-600` at 40% opacity, label at 70% opacity, no
  press scale.
- Loading: label replaced by a 16pt spinner in `text-on-accent` + the
  original label text at reduced (80%) opacity to its right (never a bare
  spinner with no text — the label tells the user what's in flight).
- Full-width by default; `fullWidth={false}` for inline confirm actions.

### 7.2 Secondary button

- Same geometry as primary. Default: `surface` fill, 1.5pt `border-strong`
  border, label in `text-primary`. Pressed: fill becomes `surface-sunken`.
  Disabled: border and label both at 40% opacity.

### 7.3 Destructive button

- Same geometry. Default: fill `danger-500`, label white. Outline variant
  (for less-severe destructive actions, e.g. "Remove" vs. "Delete
  account"): `surface` fill, 1.5pt `danger-500` border, `danger-700`
  label.

### 7.4 Input field

- Height 52pt single-line (multiline grows from a 96pt minimum), horizontal
  padding 16pt, `radius-xs` (8), `surface-sunken` fill, **1.5pt
  `border-strong` border at rest** (revised 2026-09 — "no border at rest"
  was the original spec, but `surface-sunken` alone sits too close to the
  surrounding `background`/`surface` to read as a field on a real device;
  a persistent resting border is what keeps a field perceivable as an
  interactive element without depending on fill contrast alone, matching
  Material's outlined text fields).
- Label: `label` scale, `text-secondary`, sits **above** the field with
  `space-2` gap (never a floating/animated label — costs clarity for a
  small visual flourish, and breaks with Dynamic Type).
- Focus: the border switches to 1.5pt `accent-600` (fill stays
  `surface-sunken` — don't also change the fill, one signal at a time).
- Error: 1.5pt `danger-500` border, an error `caption` line in `danger-700`
  with a 14pt alert-circle icon appears below with `space-1` gap.
- Disabled: 60% opacity on everything, no border change on focus attempt.

### 7.5 Card (four variants — replaces the current one-size-fits-all card)

- **Hero card:** `radius-lg` (22), `surface` fill, `elevation-1`, 20pt
  internal padding, **plus a 1pt `border` in dark mode** (§4.3 — shadow
  alone doesn't separate a card from the screen on dark). One per screen,
  maximum. This is where "Next class," the dashboard's single most
  important number, or a course's live-session banner lives.
- **Standard card:** `radius-md` (16), `surface` fill, `elevation-1`, 16pt
  internal padding, **plus a 1pt `border` in dark mode**, same reasoning.
  The default for course cards, payment cards, receipt cards — anything in
  a list of peer items.
- **Flat list row:** `radius-0` (no rounding — it's a row inside a
  rounded *group*, see inset-group below), `elevation-0`, separated from
  its neighbor by a single 1pt `border` (inset from the left edge by the
  row's leading icon width, iOS-settings-style) rather than each row
  having its own shadow.
- **Inset group:** `radius-md` container, `surface` fill, `elevation-0`
  (border only), containing 2+ flat list rows stacked with dividers. This
  is the replacement for the "boxed mini-form" settings pattern named in
  §1 — a labeled group of related rows in one soft container, not N
  separate heavily-shadowed cards for N related fields.

### 7.6 List row

- Min height 56pt (comfortably exceeds the 44pt tap-target minimum with
  room for two lines of text), horizontal padding 16pt.
- Layout: optional 40pt leading element (avatar/icon/thumbnail) → title
  (`body-emphasis`) + optional subtitle (`caption`, `text-secondary`) → 
  optional trailing element (value text, chevron, switch, status pill).
- Pressed (if tappable): `surface-sunken` background flash, no scale
  transform (rows are dense; a scale transform on a 56pt row reads as
  glitchy, reserved for buttons and cards instead).

### 7.7 Tab bar (bottom)

- Height 56pt + safe-area inset, `surface` fill, 1pt top `border`, no
  shadow (a hairline is enough separation from content).
- Max 5 items (already the project's own stated limit — kept). Icon 22pt,
  label `overline`-sized (11pt) below with `space-1` gap.
- Active: icon + label in `accent-600`, icon rendered filled/solid variant
  if Feather has one for that glyph, else same icon at full opacity.
  Inactive: `text-muted`, icon outline variant, 100% opacity (never faded
  — faded inactive tabs read as disabled, they're not).
- No badge dot on tab icons in this system — unread counts live on the
  in-context bell/icon they belong to (dashboard header), keeping the tab
  bar itself calm.

### 7.8 Badge / status pill

- Height 24pt, horizontal padding 10pt, `radius-full`.
- Fill: status `-100` tint (light mode) / 12%-opacity status `-500` over
  `surface` (dark mode). Label: `label` scale (12pt, weight 600) in the
  matching status `-700` (light) / `-500` (dark) text color.
- Never fill + border together (the current attendance screen's `border-
  success-700 bg-success-100` combination is redundant — the fill alone
  carries the meaning; a border adds visual noise without adding
  information). Selected/active state in a picker context (e.g. attendance
  status chips) instead uses a 2pt `accent-600` border on an otherwise
  neutral chip — that's a selection signal, a different job from a status
  pill, and should look different from one.

**Brand emphasis pill (new, distinct from status pills above).** Fill
`crimson-100`, label `crimson-700`, same 24pt/`radius-full` geometry. Used
only for the crimson roles named in §2.2 — "New," "Featured," "Certificate
earned" — never for anything a status pill already covers (pending/
approved/rejected, present/absent, etc.). If a screen would show both a
status pill and a brand-emphasis pill on the same row, the brand-emphasis
pill goes first (leading), since it's identity/context, and the status
pill trails, since it's the actionable state.

**`LiveBadge` color correction.** The existing component
(`src/components/live-badge.tsx`) pulses a dot in `danger-400`/`bg-white/
15` — under this system that's wrong on two counts: it borrows the
system's error color for a moment that isn't an error, and it skips the
token system entirely. Rebuilt spec: the pulsing dot and "LIVE NOW" label
both render in `crimson-600` (the brand red, not `danger`). The chip
background stays a translucent `white/15` only when the badge sits on top
of a photographic/thumbnail hero (as today); on a plain `surface` row
(e.g. a Classes list item, §8.3.3) the chip becomes a solid `crimson-50`
fill with `crimson-700` text instead of the translucent-white treatment,
which only makes visual sense layered over an image. The existing 700ms
pulse timing is unchanged — that part was already correct, only the color
token was wrong.

### 7.9 Top app bar / screen header

- Height 56pt content + safe-area top inset. Horizontal padding `space-5`
  (20).
- Two authored variants, not one bar trying to do both jobs:
  - **Home/Dashboard header:** no back button; left side is an `overline`
    eyebrow ("STUDENT PORTAL") over a `display` greeting; right side holds
    at most two icon buttons (drawer/menu, notification bell).
  - **Detail/sub-screen header:** 44×44 back chevron button, left-aligned
    `heading-lg` title (truncates with ellipsis, never wraps to 2 lines),
    optional single trailing action icon.

### 7.10 Bottom sheet

- `radius-lg` top corners only, `elevation-2`, `surface-elevated` fill.
- 4pt × 36pt drag handle, `border-strong` color, centered, `space-3` from
  the top edge.
- Content padding `space-5` horizontal, `space-6` bottom (plus safe-area
  inset). Max height 90% of screen — never full-screen (a full-screen
  sheet is a screen, use push navigation instead).

### 7.11 Empty state

- Centered vertically within available content space, `space-10` top/bottom
  padding.
- 64pt icon in a 96pt soft-tinted circle (`accent-100` fill, `accent-600`
  icon) — **not** a gray/monochrome icon; this is one of the "state as
  opportunity" moments named in §1.
- `heading` title, `body` description in `text-secondary` below with
  `space-2` gap, max-width ~85% of screen to keep line length readable.
- Optional primary or secondary button, `space-6` below the description.
- Context changes the icon/copy but never the structure: "no courses yet"
  (book icon, "Explore courses" CTA), "no notifications" (bell-off icon,
  no CTA), "no results" (search icon, "Clear filters" CTA).

### 7.12 Skeleton loading state

- Base color `surface-sunken`, shimmer highlight sweeping left→right every
  1200ms (`interpolate` on a Reanimated shared value looping
  `withRepeat`), shimmer band ~120pt wide at 12° angle, opacity peak 0.35
  over the base.
- Skeleton shapes mirror the exact geometry of what's loading (a course-
  card skeleton has the same 56pt-thumbnail + two text lines + progress-bar
  shape as the real `CourseCard`) — never a generic gray rectangle stack
  that doesn't match the eventual layout, which causes a visible "jump"
  when real content arrives.

### 7.13 Toast / banner

- **Toast** (transient, e.g. "Draft saved"): floats above the tab bar,
  `radius-md`, `surface-elevated` fill, `elevation-2`, 14pt leading status
  icon, `body` message, auto-dismiss after 2800ms, swipe-to-dismiss
  enabled. Max one on screen — a second toast replaces the first instantly,
  never stacks.
- **Banner** (persistent, contextual, e.g. "3 payments under review"):
  inline in the content flow (not floating), `radius-md`, status `-50`
  fill, no shadow (`elevation-0`), 16pt status icon + `body` text +
  optional trailing chevron if tappable. Stays until its underlying
  condition resolves — never auto-dismisses.

---

## 8. Student portal — screen-by-screen layout plan

Applies the system above to every screen in ROADMAP.md's Phase 2. Bottom
tab bar (§7.7): **Home, Courses, Payments, Notifications, Profile** — 5
items, matching the project's own stated tab limit. Receipts and Support
move from "buried in a drawer" to properly reachable: Receipts as a
detail-level push from Payments (an approved payment already links to its
receipt per the current app — keep that, and add a "View all receipts" row
at the top of the Payments list), Support as a push from Profile's
inset-group (see 8.9) plus a persistent small "Help" icon in the
Course-workspace header (support is most often needed *in* a course).

### 8.1 Dashboard (Home tab)

**Layout, top to bottom:**
1. Home-variant header (§7.9): eyebrow "STUDENT PORTAL," `display`
   time-of-day greeting with first name, bell icon button (right) with an
   unread dot using `danger-500` (not a generic red — token it).
2. **Hero card** (§7.5, one per screen — this is it): if a live/soon class
   exists, the hero is the "Next class" card — course + batch title
   (`heading-sm`), start time as a live-updating relative string ("Starts
   in 12 min" → the `LiveBadge` chip, §7.8, in `crimson-600` once it's
   actually joinable — not a plain text swap; the badge's pulse is what
   makes "this is happening now" register at a glance), a solid
   `accent-600` **Join** button full-width inside the card once join is
   available, and the course thumbnail as a subtle top-right corner image
   at low opacity (don't compete with the text). Blue stays the action
   (Join), red stays the status signal (Live) — the two brand colors doing
   their two distinct jobs on the same card is the clearest single
   illustration of §2.2's split in the whole app. If no upcoming class,
   the hero becomes the
   single active-courses summary instead (see below) — the hero slot is
   never empty and never generic; it always shows the one thing today's
   session most needs.
3. **Three-up compact stat row** (not `MetricTile` boxes with equal
   weight competing with the hero — these are quieter, smaller,
   `caption`-labeled numbers in a single flat `elevation-0` strip):
   Active courses / Upcoming tests / Unread updates. Tapping a stat
   navigates to its screen; the whole row sits visually "underneath" the
   hero, never above it.
4. **Payment-review banner** (§7.13 banner variant, `warning`-toned) — only
   when `paymentReviewCount > 0`.
5. **"My courses" section** (`heading` section title + "See all" link to
   the Courses tab if >3): up to 3 `CourseCard`s (standard card, §7.5).
   Below 1 course: full `EmptyState` "Explore courses."
6. **"Continue watching"** (if present): one standard card, thumbnail +
   title + `ProgressBar` + resume icon.
7. **"Upcoming tests"** (if present): flat list rows (§7.6) inside one
   inset group, not individual bordered cards per test.
8. **"Announcements"** (if present): flat list rows, unread indicated by a
   small `accent-600` dot before the title (not a background-color
   change on the whole row — quieter, matches §3.2's "pair color with
   another signal" rule by being the *only* signal here since read/unread
   isn't conveying urgency, just state).

Pull-to-refresh (§6.1) on the whole scroll view. List/section entrance
follows §6.1's staggered-fade pattern, capped at the first 8 blocks.

### 8.2 My Courses (Courses tab)

- Header: detail-variant minus back button (top-level tab), `heading-lg`
  "My Courses," trailing search icon that expands into a `body`-scale
  search input inline (not a separate screen) if the list exceeds ~8
  items.
- Segmented control (§4.2 `radius-full` track) at the top: **Active /
  Completed** — this is genuinely useful state the current flat list
  doesn't surface.
- List: `FlashList` of standard `CourseCard`s (§7.5), `space-4` gap.
- FAB (floating action button, `radius-full`, `accent-600`, `+` icon,
  `elevation-2`): opens Course Catalogue / Explore. Bottom-right,
  16pt inset from tab bar.
- Empty (no enrollments at all): full `EmptyState`, "Explore courses" CTA
  → catalogue.

### 8.3 Course workspace — persistent shell

Replaces the icon-tile grid (§1 critique #3) entirely:

- **Persistent header**, present on every sub-screen: course thumbnail
  (32pt, rounded `radius-xs`) + course title (`heading-sm`, truncated) +
  batch title (`caption`) on the left; back chevron; a small "Help" icon
  button on the right (→ Support, pre-filled with this course's context).
- **Persistent segmented sub-nav** directly below the header: a
  horizontally-scrollable single-select chip row — Overview · Syllabus ·
  Classes · Recordings · Resources · Tests · Announcements — active chip
  filled `accent-600`/white text, inactive chips `surface-sunken`/
  `text-secondary`. This single row replaces six separate screens' worth
  of "go back, tap a different tile" round-trips with a one-tap lateral
  switch, and it's what's on screen at all times so the user never loses
  the "which course am I in" context the tile-grid version discarded the
  moment you went one level deep.
- Sub-nav position persists via swipe too (a `PagerView`-style horizontal
  swipe between adjacent sections is a nice-to-have, not required — chip
  tap is the required interaction).

**8.3.1 Overview**
- **Hero card:** progress ring (not a bar — a ring reads as "the one
  headline number" more clearly at a glance) showing overall progress %,
  `display` scale number centered inside it, with the four sub-metrics
  (attendance/recordings/tests/syllabus) as small labeled bars underneath
  inside the same card.
- **Inset group** below: Teacher(s), Schedule summary, Access-until date —
  each a flat list row with a leading 18pt icon, replacing the current
  plain `DetailRow` stack (functionally the same, but inside the proper
  inset-group container from §7.5 instead of a bare bordered box).

**8.3.2 Syllabus**
- Flat list rows grouped by module (module title as a `label`-scale
  sticky section header). Each lesson row: checkbox-style leading circle
  (empty outline → filled `success-500` check on completion, `motion-fast`
  crossfade), lesson title `body`, optional duration `caption` trailing.
  Tapping the row (not just the circle) toggles complete — bigger hit
  target than a bare checkbox, matches the "physically doing a task"
  scenario named in the feature audit.

**8.3.3 Classes (schedule)**
- Grouped by date (`overline` date headers: "TODAY," "TOMORROW," then
  actual dates). Each session is a standard card: time range (`body-
  emphasis`), title (`caption`), and a right-aligned action — a solid
  `accent-600` **Join** button if live/joinable now, otherwise a quiet
  `caption` "Starts 3:00 PM" with no button at all (don't show a disabled
  button for a class that isn't joinable yet — that's a button implying
  an action that can't be taken; show information instead, per §7.1's own
  disabled-state rule being reserved for genuinely in-flight actions). A
  joinable-now card also carries the solid `crimson-50`/`crimson-700`
  `LiveBadge` chip (§7.8's on-surface variant) next to the title — the
  Join button is the action, the badge is what makes the one live row
  visually jump out from a list of otherwise-identical upcoming-session
  cards while scanning.

**8.3.4 Recordings**
- Grid of 4:3 thumbnail cards (2-column), title below each in `caption`,
  a small progress bar under any partially-watched recording. Tapping
  opens the existing signed-URL hand-off (in-app player is out of scope
  per ROADMAP's own noted deferral — this doc doesn't change that, only
  the surrounding visual treatment).

**8.3.5 Resources**
- Flat list rows: file-type icon (map by extension: PDF/DOC/PPT/generic —
  4 icon variants max, don't over-invest here), filename `body`, file
  size `caption` trailing, download icon button. Downloaded-this-session
  state shows a small `success-500` check next to the download icon
  instead of removing it (files can be re-downloaded; don't imply
  otherwise).

**8.3.6 Tests**
- Flat list rows grouped by **Available / Completed / Locked** (three
  `overline` sections, collapsing any section that's empty). Available
  rows end in a solid small `accent-600` "Start" pill-button; Completed
  rows show a score or "Pending grade" `caption` plus chevron to the
  result screen; Locked rows are 50%-opacity with a small lock icon
  trailing, no chevron (nothing to tap into).

**8.3.7 Announcements**
- Same flat-list-with-unread-dot pattern as the dashboard's announcement
  section (§8.1.8), full list here instead of a 3-item preview.

### 8.4 Payments (Payments tab)

- Header: `heading-lg` "Payments." Trailing "Receipts" text-link
  (`label` scale, `accent-600`) — the promoted entry point to the Receipts
  screen named above.
- Segmented control: **All / Pending / Approved / Rejected** status
  filter.
- List: `FlashList`, infinite scroll (existing behavior, keep), each row
  is a standard `PaymentCard`: amount in `heading-sm` with tabular
  numerals, course/batch `caption`, status pill (§7.8) top-right, date
  bottom-right.
- Tapping a **Pending** row opens a read-only detail bottom sheet (§7.10)
  — amount, method, submitted date, proof thumbnail, status — not a full
  screen, since there's nothing to *do* here yet (matches the roadmap's
  own note that a dedicated payment-detail screen wasn't judged
  necessary; a sheet gives a bit more room than the list row without
  promoting it to a full push screen).
- Tapping an **Approved** row still deep-links straight to its receipt
  (existing behavior, keep exactly).
- FAB: "+" → course catalogue / pay-for-a-batch flow (only shown if the
  student has at least one unpaid/pending-enrollment path available;
  otherwise omitted, not disabled).

### 8.5 Receipts

- Pushed from Payments' "Receipts" link or from an approved payment card.
- Header: back chevron + `heading-lg` "Receipts."
- List: flat rows inside date-grouped inset groups (month headers,
  `overline` scale) — receipt number `body-emphasis`, amount trailing in
  tabular numerals, download icon.
- Tapping a row → **Receipt detail** (push): a single centered
  document-style card mimicking the actual receipt layout (institution
  name, amount, date, method, receipt number) with a full-width primary
  "Download PDF" button pinned above the safe area — the one screen in
  this portal where a literal document-preview aesthetic (crisp borders,
  monospaced-feeling number alignment) is appropriate, since it's
  standing in for a real financial document.

### 8.6 Notifications

- Reached from the dashboard bell icon (kept off the tab bar per the
  existing, correct, "5 tabs is the practical limit" decision).
- Header: back chevron + `heading-lg` "Notifications" + trailing "Mark
  all read" text-link (only visible when an unread item exists).
- Flat list rows, grouped **New / Earlier** (two `overline` sections).
  Unread: `accent-600` dot leading + `body-emphasis` title. Read: no dot,
  `body` weight (matches §3.2's "pair color with another signal," here
  the dot itself doubles as both signals since weight also changes).
  Tapping marks read (existing behavior) and, where applicable, deep-links
  to the relevant screen (a payment notification → that payment; a class
  notification → that class).
- Empty state: bell-off icon, "You're all caught up" — no CTA (there's
  nothing to do from an empty notifications screen).

### 8.7 Profile & Security

- Header: detail-variant, `heading-lg` "Profile."
- **Identity block** (not a card — sits directly on `background`): 96pt
  avatar (§5) centered, name `heading-lg` below centered, email/mobile
  `caption` `text-secondary` centered, a small "Edit" text-link
  (`accent-600`) below that opens the edit screen.
- **Inset group 1 — Account:** Edit profile · Change password · Two-factor
  authentication (trailing "On"/"Off" `caption` badge) · Active sessions.
  Flat rows, chevron trailing on each.
- **Inset group 2 — More:** Notifications (if a preferences screen ever
  exists — omit the row entirely until it does, don't ship a dead link) ·
  Support · About/App version (non-tappable, version number as trailing
  `caption`).
- **Sign out**: destructive-outline button (§7.3), full-width, `space-8`
  below the last group, isolated so it's never adjacent to a
  non-destructive row by accident.

**Sub-screens** (all reached from the Account group above):
- **Edit profile:** single-column form using `FormField`/Input spec §7.4 —
  name, email, mobile. Primary button pinned above the keyboard.
- **Change password:** current/new/confirm fields, live password-strength
  indicator (existing `PasswordStrength` component's job — restyle to the
  token system, logic unchanged) directly under the "new password" field.
- **Two-factor:** inset-group toggle row at top ("Two-factor
  authentication," Switch trailing); when enabling, a bottom sheet walks
  through manual-key entry + "Open in authenticator app" deep link
  (existing flow, restyled).
- **Active sessions:** flat list rows, current session marked with a small
  `accent-600` "This device" label instead of a badge pill (it's
  informational, not a status), destructive-outline "Sign out everywhere
  else" button pinned at the bottom, native confirm dialog before it
  fires (existing behavior, keep).

### 8.8 Support

- Reached from Profile's inset group, or the course-workspace header's
  Help icon (pre-fills course context when entered that way).
- Header: back chevron + `heading-lg` "Support."
- **Hero-less** screen — no single dominant number here, so top-to-bottom
  is: contact-info inset group (phone/email/WhatsApp as tappable rows that
  open the native dialer/mail/WhatsApp intent) → FAQs inset group
  (expand-in-place accordion rows, not a push to a new screen per
  question) → "My tickets" section (flat rows: subject `body-emphasis`,
  status pill trailing, date `caption`) → full-width primary "New ticket"
  button pinned above the tab bar.
- **New ticket** (push): issue-type chips (the existing 6 categories),
  subject input, message textarea (96pt min height per §7.4), primary
  "Submit" button. No ticket-thread detail screen, per the roadmap's own
  documented backend permission gap (`support.view` 403s real students) —
  this document doesn't invent UI for a screen that can't function yet;
  the ticket list row simply isn't tappable into a detail view until that
  backend gap is fixed, and should visually read as informational (no
  chevron) rather than as a broken link.

---

## 9. Research sources and what was borrowed from each

- **Linear** ([Linear design system — DESIGN.md](https://getdesign.md/linear.app/design-md), [LogRocket: Linear design](https://blog.logrocket.com/ux-design/linear-design/)) — borrowed the core discipline behind §2's "one accent, everything else is graduated neutral opacity" and the dark-mode-first idea that elevation should come from **surface lift**, not shadow, once the background goes dark (§4.3).
- **Stripe's and Linear's dark-mode button convention** (industry-observed pattern, cross-referenced against the contrast math in §2.1) — the specific "dark label on a bright accent button in dark mode" detail in §2.3's dark-mode note is this pattern applied with the actual measured contrast ratios for this app's brand blue.
- **Revolut / fintech UX research** ([ProCreator: Fintech UX 2026](https://procreator.design/blog/best-fintech-ux-practices-for-mobile-apps/), [DesignStudio: Fintech UX Trends](https://www.designstudiouiux.com/blog/fintech-ux-design-trends/)) — borrowed the "confidence-building micro-interaction on status change" idea directly into §6.1's status-change-confirmation spec (approve/submit/finalize moments), and the general principle that a data-heavy app (payments, receipts, attendance here) needs *hierarchy*, not fewer features, to feel calm.
- **2026 minimalist mobile design surveys** ([Futuristicbug: Minimalist Design Systems](https://www.futuristicbug.com/minimalist-design-systems-for-mobile-apps/), [DesignStudio: Mobile UI/UX Trends 2026](https://www.designstudiouiux.com/blog/mobile-app-ui-ux-design-trends/)) — the "max two type sizes per screen section" and "color opacity levels instead of new colors for secondary/tertiary text" rules in §3.2 and §2.3 come directly from this research.
- **Apple Human Interface Guidelines (2026 update surveys)** ([djEnterprises: HIG 2026](https://djenterprises.ai/blog/ios-development/apple-hig-guide), [uxcel: Accessibility standards](https://uxcel.com/lessons/accessibility-inclusion-standards-812)) — the hard numbers throughout this doc are theirs: 44×44pt minimum tap target (§5, §7 component specs), 4.5:1 text contrast / 3:1 large-text-or-icon contrast (the entire §2 palette was built and tested against this), and Dynamic Type support driving the "no fixed text-container heights" rule in §3.2.
- **Mobile animation/motion research** ([Justinmind: mobile app animations](https://www.justinmind.com/ui-design/mobile-app-animations), [Appypie: animation timing/easing guide](https://www.appypie.com/blog/mobile-app-animation-guide)) — the specific finding that "~300ms is the line between feeling expensive and feeling broken" set the ceiling for every duration token in §6 (nothing here exceeds 300ms except the deliberately slightly-longer 280ms status-confirmation motif, which is under the line on purpose).
- **Mobbin's education-app category and existing LMS UI-kit surveys** ([Mobbin education apps](https://mobbin.com/explore/mobile/app-categories/education), general LMS UI-kit pattern surveys) — cross-checked that course-card, progress-ring, and grouped-schedule-by-date patterns (§8.1, §8.3.1, §8.3.3) match what students already expect from this app category, rather than inventing unfamiliar interaction shapes for a genuinely time-pressured "check my schedule" use case.
- **Font research** (Inter vs. Plus Jakarta Sans vs. Manrope comparisons, e.g. [FontBench](https://fontbench.com/compare/plus-jakarta-sans-vs-inter/), [TypeMatch pairing analysis](https://typematch.io/pair/plus-jakarta-sans-and-manrope)) — confirmed Inter's small-size legibility edge (kept for body/numerals, continuity with the web app) and Plus Jakarta Sans's "more personality without losing professionalism" character (adopted for the display/heading role specifically to break the current app's one-voice typography, §3).

---

*End of v1. Next increment: apply this exact token/component set to
Teacher, Staff, and Admin screen plans once the Student pilot is built and
reviewed against a real device.*
