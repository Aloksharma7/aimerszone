import { useEffect } from 'react';
import type { ViewStyle } from 'react-native';
import { View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

export type SkeletonBlockProps = {
  width: number | `${number}%`;
  height: number;
  radius?: number;
  className?: string;
};

/**
 * DESIGN-SYSTEM.md §7.12 — base `surface-sunken`, shimmer sweeping
 * left-to-right every 1200ms, peak opacity 0.35 over the base. Compose
 * several `SkeletonBlock`s to mirror the exact geometry of what's loading
 * (never a generic gray rectangle stack) — see `CourseCardSkeleton` example
 * usage pattern noted in BUILD-LOG-PHASE1.md.
 */
export function SkeletonBlock({ width, height, radius = 8, className = '' }: SkeletonBlockProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(withTiming(1, { duration: 1200, easing: Easing.linear }), -1, false);
  }, [progress]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.5, 1], [1, 0.65, 1]),
  }));

  const containerStyle: ViewStyle = {
    width: width as number,
    height,
    borderRadius: radius,
    overflow: 'hidden',
  };

  return (
    <View style={containerStyle} className={`bg-surface-sunken ${className}`}>
      <Animated.View style={[{ flex: 1 }, style]} className="bg-surface-sunken" />
    </View>
  );
}

/** A reasonable generic row skeleton (avatar + two lines) for lists whose real row shape isn't known yet. */
export function ListRowSkeleton() {
  return (
    <View className="flex-row items-center px-4 py-3" style={{ gap: 12 }}>
      <SkeletonBlock width={40} height={40} radius={20} />
      <View style={{ gap: 8, flex: 1 }}>
        <SkeletonBlock width="60%" height={14} />
        <SkeletonBlock width="35%" height={12} />
      </View>
    </View>
  );
}
