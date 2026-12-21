/**
 * Non-className token re-exports — DESIGN-SYSTEM.md tokens for contexts
 * that can't consume a NativeWind `className` (StatusBar backgroundColor,
 * app.json/splash config, chart libraries, Reanimated worklets, native
 * module calls). This is the ONLY other place token values are allowed to
 * live besides tailwind.config.js — per TECH-STACK.md's "Token wiring"
 * section, if a value changes, update both files by hand in the same
 * commit. Do not invent a third numbering scheme.
 */

export const COLORS = {
  light: {
    background: '#F7F8FA',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    surfaceSunken: '#E8EBEF',
    border: '#E7EAEE',
    borderStrong: '#D5DAE1',
    textPrimary: '#10151B',
    textSecondary: '#57606B',
    textMuted: '#8A94A0',
    textOnAccent: '#FFFFFF',
    textInverse: '#FFFFFF',
  },
  dark: {
    background: '#0B0E13',
    surface: '#161B22',
    surfaceElevated: '#1F2530',
    surfaceSunken: '#090C11',
    border: '#232A34',
    borderStrong: '#3A4452',
    textPrimary: '#E4E7EC',
    textSecondary: '#A6AFBC',
    textMuted: '#6E7885',
    textOnAccent: '#04141F',
    textInverse: '#0B0E13',
  },
  accent: {
    50: '#EBF9FF',
    100: '#CEEFFD',
    200: '#9FE0FB',
    300: '#66CDF6',
    400: '#29B8EF',
    500: '#00ADEF',
    600: '#007AAD',
    700: '#08567D',
    800: '#072F46',
    900: '#051F2F',
  },
  crimson: {
    50: '#FCEDEE',
    100: '#F7D4D6',
    600: '#D4353D',
    700: '#C22931',
  },
  success: { 50: '#F0FDF4', 100: '#DCFCE7', 500: '#22C55E', 600: '#16A34A', 700: '#15803D' },
  warning: { 50: '#FFFBEB', 100: '#FEF9C3', 500: '#EAB308', 600: '#CA8A04', 700: '#A16207' },
  danger: { 50: '#FEF2F2', 100: '#FEE2E2', 500: '#EF4444', 600: '#DC2626', 700: '#B91C1C' },
  info: { 50: '#F0F9FF', 100: '#E0F2FE', 500: '#0EA5E9', 600: '#0284C7', 700: '#0369A1' },
} as const;

/**
 * Dark-mode primary-button asymmetry — DESIGN-SYSTEM.md §2.3's "Dark-mode
 * accent note". In dark mode, primary buttons/CTAs fill with `accent-500`
 * (not `accent-600`) paired with DARK label text (`textOnAccent.dark`,
 * 8.9:1 contrast) — not white. This is intentional; do not "fix" it back to
 * white to match light mode.
 */
export const PRIMARY_BUTTON_FILL = {
  light: COLORS.accent[600],
  dark: COLORS.accent[500],
} as const;

export const RADIUS = {
  none: 0,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  full: 9999,
} as const;

/** DESIGN-SYSTEM.md §4.1 — matches Tailwind's default spacing scale (Nx4px) exactly. */
export const SPACING = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

/**
 * Elevation as RN style objects — see the boxShadow comment in
 * tailwind.config.js for why these exist alongside the `shadow-1`/`shadow-2`
 * className tokens (Android needs `elevation`, iOS needs shadow* props;
 * a single object guarantees both platforms render consistently).
 */
export const ELEVATION_1 = {
  shadowColor: '#10151B',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.05,
  shadowRadius: 20,
  elevation: 3,
} as const;

export const ELEVATION_2 = {
  shadowColor: '#10151B',
  shadowOffset: { width: 0, height: 20 },
  shadowOpacity: 0.16,
  shadowRadius: 48,
  elevation: 8,
} as const;

/** DESIGN-SYSTEM.md §6 — motion durations/easing. Every animation uses one of these. */
export const MOTION = {
  pressIn: 90,
  pressOut: 140,
  fast: 160,
  standard: 240,
  standardSpring: { damping: 18, stiffness: 220 },
  screen: 300,
  sheet: 280,
  sheetSpring: { damping: 20, stiffness: 260 },
} as const;

/** DESIGN-SYSTEM.md §7.13 */
export const TOAST_DURATION_MS = 2800;

/** DESIGN-SYSTEM.md §6.1.3 — list entrance stagger, capped at first 8 items. */
export const LIST_ENTRANCE_STAGGER_MS = 40;
export const LIST_ENTRANCE_CAP = 8;
