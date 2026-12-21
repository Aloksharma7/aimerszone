import { useCallback } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';

import { MOTION } from '@/constants/theme';

let reduceMotionEnabled = false;
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((enabled) => {
    reduceMotionEnabled = enabled;
  })
  .catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
  reduceMotionEnabled = enabled;
});

/**
 * Button/card/row press-scale — DESIGN-SYSTEM.md §6.1.1: `1 -> 0.97` over
 * 90ms in / 140ms out. Collapses to ~instant when the OS "Reduce Motion"
 * setting is on (§6's reduced-motion rule).
 */
export function usePressScale(target = 0.97) {
  const scale = useSharedValue(1);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const onPressIn = useCallback(() => {
    scale.value = withTiming(target, {
      duration: reduceMotionEnabled ? 10 : MOTION.pressIn,
      easing: Easing.out(Easing.quad),
    });
  }, [scale, target]);

  const onPressOut = useCallback(() => {
    scale.value = withTiming(1, {
      duration: reduceMotionEnabled ? 10 : MOTION.pressOut,
      easing: Easing.out(Easing.quad),
    });
  }, [scale]);

  return { style, onPressIn, onPressOut };
}
