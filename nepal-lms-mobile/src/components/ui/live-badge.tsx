import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';

import { COLORS } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';

export type LiveBadgeProps = {
  /** `surface`: solid crimson-50/crimson-700 chip for a plain row (§8.3.3). `overlay`: translucent white/15 chip layered on a photographic hero (§7.8's original treatment). */
  variant?: 'surface' | 'overlay';
  label?: string;
  className?: string;
};

/**
 * DESIGN-SYSTEM.md §7.8's `LiveBadge` color correction — crimson, not
 * `danger`. Pulse timing (700ms) is unchanged from the old component; only
 * the color token was wrong.
 */
export function LiveBadge({ variant = 'surface', label = 'LIVE NOW', className = '' }: LiveBadgeProps) {
  const opacity = useSharedValue(1);
  const { isDark } = useThemeColors();

  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.35, { duration: 700, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [opacity]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const isOverlay = variant === 'overlay';
  const dotColor = isOverlay ? '#FFFFFF' : COLORS.crimson[600];
  // §2.4's reasoning for status pills applies equally here even though
  // crimson isn't in that table: a solid `crimson-50` chip on a near-black
  // dark-mode screen reads as a stray light patch, and `crimson-700` text
  // goes muddy on dark — the mid-tone `crimson-600` is what stays legible
  // for both the fill (as a translucent tint) and the label text.
  const textColor = isOverlay ? '#FFFFFF' : isDark ? COLORS.crimson[600] : COLORS.crimson[700];

  return (
    <View
      className={`h-6 flex-row items-center self-start rounded-full px-2.5 ${
        isOverlay ? 'bg-white/15' : 'bg-crimson-50 dark:bg-crimson-600/[0.12]'
      } ${className}`}
    >
      <Animated.View style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: dotColor }, dotStyle]} />
      <Animated.Text
        style={{
          marginLeft: 6,
          fontSize: 12,
          fontWeight: '600',
          color: textColor,
        }}
      >
        {label}
      </Animated.Text>
    </View>
  );
}
