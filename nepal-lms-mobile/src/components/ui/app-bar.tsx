import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { AppText } from './text';

// DESIGN-SYSTEM.md §5 — "secondary tappable icon" standalone size is 22pt;
// was previously 20pt here (and 24pt on the back chevron below) — two
// slightly different hardcoded numbers for the same "standalone icon"
// role. Unified on the one documented value.
const ICON_SIZE = 22;

// Bell/menu/back don't take a screen-reader label through the public props
// (HomeAppBar/DetailAppBar only expose Feather glyph names), so a small
// fixed map fills in sensible announcements for the icons this component
// actually uses rather than leaving every icon button silently labeled
// "button".
const ICON_LABELS: Partial<Record<keyof typeof Feather.glyphMap, string>> = {
  bell: 'Notifications',
  menu: 'Open menu',
  'chevron-left': 'Back',
};

function IconButton({
  icon,
  onPress,
  badge,
}: {
  icon: keyof typeof Feather.glyphMap;
  onPress?: () => void;
  badge?: boolean;
}) {
  const { textSecondary } = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={ICON_LABELS[icon] ?? icon.replace(/-/g, ' ')}
      className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface"
    >
      <Feather name={icon} size={ICON_SIZE} color={textSecondary} />
      {badge ? <View className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-danger-500" /> : null}
    </Pressable>
  );
}

export type HomeAppBarProps = {
  eyebrow: string;
  greeting: string;
  onPressBell?: () => void;
  hasUnread?: boolean;
  onPressMenu?: () => void;
};

/** DESIGN-SYSTEM.md §7.9 — Home/Dashboard variant: no back button, eyebrow + display greeting, up to two trailing icons. */
export function HomeAppBar({ eyebrow, greeting, onPressBell, hasUnread, onPressMenu }: HomeAppBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} className="bg-background px-5 pb-3">
      <View className="min-h-[56px] flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <AppText variant="overline">{eyebrow}</AppText>
          <AppText variant="display" numberOfLines={1}>
            {greeting}
          </AppText>
        </View>
        <View className="flex-row" style={{ gap: 8 }}>
          {onPressMenu ? <IconButton icon="menu" onPress={onPressMenu} /> : null}
          {onPressBell ? <IconButton icon="bell" onPress={onPressBell} badge={hasUnread} /> : null}
        </View>
      </View>
    </View>
  );
}

export type DetailAppBarProps = {
  title: string;
  onBack?: () => void;
  trailingIcon?: keyof typeof Feather.glyphMap;
  onPressTrailing?: () => void;
  /**
   * Optional custom trailing content (e.g. a "Mark all read" text link) for
   * the rare sub-screen §8 specs with a text-link trailing action instead of
   * an icon button. Takes precedence over `trailingIcon` when both are
   * passed. Keeps every detail-header screen on this one shared component
   * instead of a hand-rolled header copy for the one screen that needs a
   * different trailing element.
   */
  trailingElement?: ReactNode;
};

/** DESIGN-SYSTEM.md §7.9 — Detail/sub-screen variant: back chevron, left-aligned title (ellipsis, never wraps), one optional trailing action. */
export function DetailAppBar({ title, onBack, trailingIcon, onPressTrailing, trailingElement }: DetailAppBarProps) {
  const insets = useSafeAreaInsets();
  const { textPrimary } = useThemeColors();
  return (
    <View style={{ paddingTop: insets.top }} className="border-b border-border bg-surface px-5">
      <View className="h-14 flex-row items-center">
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            className="mr-2 h-11 w-11 items-center justify-center"
          >
            <Feather name="chevron-left" size={ICON_SIZE} color={textPrimary} />
          </Pressable>
        ) : null}
        <AppText variant="heading-lg" numberOfLines={1} className="flex-1">
          {title}
        </AppText>
        {trailingElement ?? (trailingIcon ? <IconButton icon={trailingIcon} onPress={onPressTrailing} /> : null)}
      </View>
    </View>
  );
}
