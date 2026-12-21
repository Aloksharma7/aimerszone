import { Children, isValidElement } from 'react';
import { Pressable, View } from 'react-native';
import type { ViewProps } from 'react-native';
import Animated from 'react-native-reanimated';

import { ELEVATION_1 } from '@/constants/theme';

import { usePressScale } from './use-press-scale';

export type CardVariant = 'hero' | 'standard';

export type CardProps = ViewProps & {
  variant?: CardVariant;
  /** Pass to make the whole card tappable (adds the §6.1.1 press-scale). Cards without onPress render as plain static surfaces. */
  onPress?: () => void;
  className?: string;
};

const VARIANT_CLASS: Record<CardVariant, string> = {
  // DESIGN-SYSTEM.md §7.5 — radius-lg (22) hero, radius-md (16) standard.
  // §4.3 documents that dark mode communicates elevation via a lighter fill
  // *plus* a 1px border, never shadow alone (shadow barely renders against
  // a near-black background) — the `dark:border` here was missing, so
  // cards in dark mode had only ELEVATION_1 (a no-op shadow) separating
  // them from the screen, which is a real contributor to the "everything
  // is one flat mass" complaint. Light mode is unaffected (shadow already
  // reads clearly there) so no border is added for it.
  hero: 'rounded-lg bg-surface p-5 dark:border dark:border-border',
  standard: 'rounded-md bg-surface p-4 dark:border dark:border-border',
};

/** Hero (one per screen, max) or standard (peer-list-item) surface — §7.5. */
export function Card({ variant = 'standard', onPress, className = '', style, children, ...props }: CardProps) {
  const { style: pressStyle, onPressIn, onPressOut } = usePressScale(0.98);

  if (!onPress) {
    return (
      <View style={[ELEVATION_1, style]} className={`${VARIANT_CLASS[variant]} ${className}`} {...props}>
        {children}
      </View>
    );
  }

  return (
    <Animated.View style={[ELEVATION_1, pressStyle, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        className={`${VARIANT_CLASS[variant]} ${className}`}
        {...props}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export type InsetGroupProps = ViewProps & { className?: string };

/**
 * DESIGN-SYSTEM.md §7.5's "inset group" — a labeled group of flat
 * `ListRow`s in one soft container (radius-md, border only, no shadow),
 * replacing the old "boxed mini-form per field" settings pattern. Pass
 * `ListRow`s as children — a 1pt divider is inserted between them
 * automatically.
 */
export function InsetGroup({ className = '', children, ...props }: InsetGroupProps) {
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View className={`overflow-hidden rounded-md border border-border bg-surface ${className}`} {...props}>
      {items.map((child, index) => (
        <View key={index}>
          {child}
          {index < items.length - 1 ? <View className="ml-14 h-px bg-border" /> : null}
        </View>
      ))}
    </View>
  );
}
