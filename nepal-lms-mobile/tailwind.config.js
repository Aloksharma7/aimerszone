/**
 * Single source of truth for design tokens, transcribed directly from
 * nepal-lms-mobile-redesign/DESIGN-SYSTEM.md (§2 color, §3 typography,
 * §4 spacing/radius/elevation). Never hand-add a raw hex/px value to a
 * component — extend this file instead. See src/constants/theme.ts for the
 * same values re-exported for non-className contexts (StatusBar, splash
 * config, chart libs).
 *
 * Tailwind's default spacing scale (space-1=4px … space-16=64px) already
 * matches DESIGN-SYSTEM.md §4.1 exactly (Nx4px), so it is intentionally left
 * un-overridden — use `p-4`, `px-5`, `gap-2` etc. directly.
 */
function withOpacity(cssVar) {
  return ({ opacityValue }) => {
    if (opacityValue !== undefined) {
      return `rgb(var(${cssVar}) / ${opacityValue})`;
    }
    return `rgb(var(${cssVar}))`;
  };
}

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'media',
  content: ['./src/app/**/*.{js,jsx,ts,tsx}', './src/components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // --- Semantic neutrals/text (light+dark via CSS vars, §2.3) ---
        background: withOpacity('--color-background'),
        surface: withOpacity('--color-surface'),
        'surface-elevated': withOpacity('--color-surface-elevated'),
        'surface-sunken': withOpacity('--color-surface-sunken'),
        border: withOpacity('--color-border'),
        'border-strong': withOpacity('--color-border-strong'),
        'text-primary': withOpacity('--color-text-primary'),
        'text-secondary': withOpacity('--color-text-secondary'),
        'text-muted': withOpacity('--color-text-muted'),
        'text-on-accent': withOpacity('--color-text-on-accent'),
        'text-inverse': withOpacity('--color-text-inverse'),

        // --- Accent scale — brand blue, §2.1. Fixed ramp; components pick
        // the step per documented rule (accent-600 is the ONLY step used
        // for text/links/button-fill in light mode; dark-mode primary
        // buttons deliberately use accent-500 + text-on-accent, see
        // src/components/ui/button.tsx) ---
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

        // --- Crimson — second brand color, §2.2. Never used for `danger`. ---
        crimson: {
          50: '#FCEDEE',
          100: '#F7D4D6',
          600: '#D4353D',
          700: '#C22931',
        },

        // --- Semantic status colors, §2.4 ---
        success: {
          50: '#F0FDF4',
          100: '#DCFCE7',
          500: '#22C55E',
          600: '#16A34A',
          700: '#15803D',
        },
        warning: {
          50: '#FFFBEB',
          100: '#FEF9C3',
          500: '#EAB308',
          600: '#CA8A04',
          700: '#A16207',
        },
        danger: {
          50: '#FEF2F2',
          100: '#FEE2E2',
          500: '#EF4444',
          600: '#DC2626',
          700: '#B91C1C',
        },
        info: {
          50: '#F0F9FF',
          100: '#E0F2FE',
          500: '#0EA5E9',
          600: '#0284C7',
          700: '#0369A1',
        },
      },

      // --- Corner radius scale, §4.2 — overrides Tailwind defaults on
      // purpose so `rounded-md` etc. always means the design-system value. ---
      borderRadius: {
        none: '0px',
        xs: '8px',
        sm: '12px',
        md: '16px',
        lg: '22px',
        full: '9999px',
      },

      // --- Typography scale, §3.1. Font family is applied separately via
      // the `font-*` classes below (or, preferably, through the <AppText>
      // component in src/components/ui/text.tsx, which pairs the right
      // size+family+weight for a given `variant` automatically). ---
      fontSize: {
        'display-lg': ['32px', { lineHeight: '38px' }],
        display: ['26px', { lineHeight: '32px' }],
        'heading-lg': ['22px', { lineHeight: '28px' }],
        heading: ['18px', { lineHeight: '24px' }],
        'heading-sm': ['16px', { lineHeight: '22px' }],
        'body-lg': ['16px', { lineHeight: '24px' }],
        body: ['14px', { lineHeight: '20px' }],
        'body-emphasis': ['14px', { lineHeight: '20px' }],
        caption: ['13px', { lineHeight: '18px' }],
        label: ['12px', { lineHeight: '16px' }],
        overline: ['11px', { lineHeight: '14px' }],
      },

      // Font families map to the exact Expo Google Fonts constant names
      // loaded in src/app/_layout.tsx via useFonts(). Never load a third
      // family — §3 is explicit about this being a two-font system (plus
      // the Devanagari fallback).
      fontFamily: {
        'jakarta-semibold': ['PlusJakartaSans_600SemiBold'],
        'jakarta-bold': ['PlusJakartaSans_700Bold'],
        'inter-regular': ['Inter_400Regular'],
        'inter-semibold': ['Inter_600SemiBold'],
        'inter-bold': ['Inter_700Bold'],
        devanagari: ['NotoSansDevanagari_400Regular'],
        'devanagari-semibold': ['NotoSansDevanagari_600SemiBold'],
      },

      // --- Elevation, §4.3. Light mode only — dark mode communicates
      // elevation via surface lift instead (see components), never shadow.
      // NOTE: React Native's shadow model doesn't support layered
      // (multi-value) box-shadow the way CSS does, so each token below is
      // simplified to its single dominant layer (the spec's fainter
      // 1px/2px hairline layer is dropped — visually negligible on native
      // at these low opacities). For guaranteed cross-platform elevation
      // (Android needs a separate `elevation` prop, iOS reads shadow*
      // style props), prefer the ELEVATION_1 / ELEVATION_2 style objects in
      // src/constants/theme.ts over the `shadow-1`/`shadow-2` className on
      // Android-critical surfaces. ---
      boxShadow: {
        1: '0 8px 20px rgba(16,21,27,0.05)',
        2: '0 20px 48px rgba(16,21,27,0.16)',
      },
    },
  },
  plugins: [],
};
