import { useColorScheme } from 'react-native';

import { COLORS } from '@/constants/theme';

/**
 * Scheme-aware neutral token lookup for the few call sites that need a raw
 * `color` prop (Feather icon `color`, `ActivityIndicator` `color`,
 * `TextInput`'s `placeholderTextColor`) rather than a NativeWind
 * `className` — those can't pick up the `dark:` variant automatically the
 * way a `className`-based color does. Every such call site must go through
 * this hook instead of reaching for `COLORS.light.*` directly, which is a
 * light-mode-only value and was the source of several dark-mode bugs this
 * hook fixes (icons and placeholders staying light-mode-colored in dark
 * mode). See DESIGN-SYSTEM.md §2.3.
 */
export function useThemeColors() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return { ...(isDark ? COLORS.dark : COLORS.light), isDark };
}
