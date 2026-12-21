import { Feather } from '@expo/vector-icons';
import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';

import { ELEVATION_2 } from '@/constants/theme';

import { usePressScale } from './use-press-scale';

export type FabProps = {
  icon?: keyof typeof Feather.glyphMap;
  onPress: () => void;
  /** Screen-reader label for this icon-only button. Defaults to "Add" (matching the default `plus` icon). */
  accessibilityLabel?: string;
  className?: string;
};

/** DESIGN-SYSTEM.md §8.2 — radius-full, accent-600, elevation-2. Bottom-right, 16pt inset from the tab bar. */
export function Fab({ icon = 'plus', onPress, accessibilityLabel = 'Add', className = '' }: FabProps) {
  const { style, onPressIn, onPressOut } = usePressScale(0.94);
  return (
    <Animated.View style={[ELEVATION_2, style]} className={`absolute bottom-4 right-5 ${className}`}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        className="h-14 w-14 items-center justify-center rounded-full bg-accent-600 dark:bg-accent-500"
      >
        <Feather name={icon} size={24} color="#FFFFFF" />
      </Pressable>
    </Animated.View>
  );
}
