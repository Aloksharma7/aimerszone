import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, Pressable } from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import Animated from 'react-native-reanimated';

import { COLORS } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';

import { AppText } from './text';
import { usePressScale } from './use-press-scale';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'destructive-outline';

export type ButtonProps = {
  label: string;
  onPress?: (event: GestureResponderEvent) => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  leadingIcon?: keyof typeof Feather.glyphMap;
  className?: string;
  testID?: string;
};

const CONTAINER_BASE = 'h-[52px] flex-row items-center justify-center rounded-md px-5';

const VARIANT_CONTAINER: Record<ButtonVariant, string> = {
  // DESIGN-SYSTEM.md §7.1 — dark-mode primary fill is accent-500, not
  // accent-600 (the deliberate asymmetry in §2.3's dark-mode note).
  primary: 'bg-accent-600 active:bg-accent-700 dark:bg-accent-500 dark:active:bg-accent-400',
  secondary: 'bg-surface border-[1.5px] border-border-strong active:bg-surface-sunken',
  destructive: 'bg-danger-500 active:bg-danger-600',
  'destructive-outline': 'bg-surface border-[1.5px] border-danger-500',
};

const VARIANT_DISABLED_CONTAINER: Record<ButtonVariant, string> = {
  primary: 'bg-accent-600/40 dark:bg-accent-500/40',
  secondary: 'bg-surface border-[1.5px] border-border-strong/40',
  destructive: 'bg-danger-500/40',
  'destructive-outline': 'bg-surface border-[1.5px] border-danger-500/40',
};

const VARIANT_LABEL_CLASS: Record<ButtonVariant, string> = {
  primary: 'text-text-on-accent',
  secondary: 'text-text-primary',
  destructive: 'text-white',
  // §2.4 — deep `-700` status text goes muddy on a dark surface; swaps to
  // the mid-tone `-500` in dark mode like every other status text color.
  'destructive-outline': 'text-danger-700 dark:text-danger-500',
};

/**
 * Icon/spinner colors are raw `color` props (Feather, ActivityIndicator),
 * so they can't pick up a `dark:` className the way the label text does —
 * each variant needs its light/dark pair computed explicitly, mirroring
 * the same tokens `VARIANT_LABEL_CLASS` uses. `primary` in particular must
 * track §2.3's dark-mode asymmetry (dark label on the brighter accent-500
 * fill) — a spinner hardcoded to light-mode white would otherwise sit next
 * to a dark-colored label in dark mode.
 */
function spinnerColor(variant: ButtonVariant, isDark: boolean): string {
  switch (variant) {
    case 'primary':
      return isDark ? COLORS.dark.textOnAccent : COLORS.light.textOnAccent;
    case 'secondary':
      return isDark ? COLORS.dark.textPrimary : COLORS.light.textPrimary;
    case 'destructive':
      return '#FFFFFF';
    case 'destructive-outline':
      return isDark ? COLORS.danger[500] : COLORS.danger[700];
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  fullWidth = true,
  leadingIcon,
  className = '',
  testID,
}: ButtonProps) {
  const isInteractive = !disabled && !loading;
  const { style, onPressIn, onPressOut } = usePressScale();
  const { isDark } = useThemeColors();
  const iconColor = spinnerColor(variant, isDark);

  return (
    <Animated.View style={isInteractive ? style : undefined} className={fullWidth ? 'w-full' : 'self-start'}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: disabled || loading, busy: loading }}
        disabled={!isInteractive}
        onPress={onPress}
        onPressIn={isInteractive ? onPressIn : undefined}
        onPressOut={isInteractive ? onPressOut : undefined}
        testID={testID}
        className={`${CONTAINER_BASE} ${disabled ? VARIANT_DISABLED_CONTAINER[variant] : VARIANT_CONTAINER[variant]} ${className}`}
      >
        {loading ? (
          <>
            <ActivityIndicator size="small" color={iconColor} />
            <AppText variant="label" className={`ml-2 opacity-80 ${VARIANT_LABEL_CLASS[variant]}`}>
              {label}
            </AppText>
          </>
        ) : (
          <>
            {leadingIcon ? (
              <Feather name={leadingIcon} size={18} color={iconColor} style={{ marginRight: 8 }} />
            ) : null}
            <AppText variant="label" className={disabled ? `opacity-70 ${VARIANT_LABEL_CLASS[variant]}` : VARIANT_LABEL_CLASS[variant]}>
              {label}
            </AppText>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
