import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { AppText } from './text';

export type ListRowProps = {
  title: string;
  subtitle?: string;
  /** Leading avatar/icon/thumbnail, ~40pt. */
  leading?: ReactNode;
  /** Trailing value text, switch, status pill, etc. Mutually exclusive with `chevron`. */
  trailing?: ReactNode;
  /** Shorthand for a trailing chevron — set automatically when `onPress` is passed and no explicit `trailing` is given. */
  chevron?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  className?: string;
  /**
   * Defaults to 1. DESIGN-SYSTEM.md's audit item on truncation names
   * "notification text" explicitly as content that should wrap rather than
   * hide information — pass 2 for rows whose title is the primary content
   * (announcement/notification titles), not just a label next to a value.
   */
  titleNumberOfLines?: number;
};

/**
 * DESIGN-SYSTEM.md §7.6. Min height 56pt, no scale-press transform (rows
 * are dense — a scale transform reads as glitchy here, reserved for
 * buttons/cards instead); pressed state is a flat `surface-sunken`
 * background flash.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  chevron,
  onPress,
  disabled,
  className = '',
  titleNumberOfLines = 1,
}: ListRowProps) {
  const showChevron = chevron ?? (Boolean(onPress) && !trailing);
  const { textMuted } = useThemeColors();

  const content = (
    <View className={`min-h-[56px] flex-row items-center px-4 py-2 ${disabled ? 'opacity-50' : ''}`}>
      {leading ? <View className="mr-3 h-10 w-10 items-center justify-center">{leading}</View> : null}
      <View className="flex-1">
        <AppText variant="body-emphasis" numberOfLines={titleNumberOfLines}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {showChevron ? <Feather name="chevron-right" size={18} color={textMuted} style={{ marginLeft: 8 }} /> : null}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      className={`active:bg-surface-sunken ${className}`}
    >
      {content}
    </Pressable>
  );
}
