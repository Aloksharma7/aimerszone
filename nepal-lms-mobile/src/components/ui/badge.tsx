import { Pressable, View } from 'react-native';

import { AppText } from './text';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info';

const TONE_CLASS: Record<StatusTone, { fill: string; text: string }> = {
  success: { fill: 'bg-success-100 dark:bg-success-500/[0.12]', text: 'text-success-700 dark:text-success-500' },
  warning: { fill: 'bg-warning-100 dark:bg-warning-500/[0.12]', text: 'text-warning-700 dark:text-warning-500' },
  danger: { fill: 'bg-danger-100 dark:bg-danger-500/[0.12]', text: 'text-danger-700 dark:text-danger-500' },
  info: { fill: 'bg-info-100 dark:bg-info-500/[0.12]', text: 'text-info-700 dark:text-info-500' },
};

export type StatusPillProps = {
  label: string;
  tone: StatusTone;
  className?: string;
};

/** DESIGN-SYSTEM.md §7.8 — status pill. Never fill+border together. */
export function StatusPill({ label, tone, className = '' }: StatusPillProps) {
  const { fill, text } = TONE_CLASS[tone];
  return (
    <View className={`h-6 items-center justify-center self-start rounded-full px-2.5 ${fill} ${className}`}>
      <AppText variant="label" className={text}>
        {label}
      </AppText>
    </View>
  );
}

/**
 * §7.8's "selected/active" chip state (a picker context, e.g. attendance
 * status chips) — a 2pt accent border on an otherwise neutral chip. A
 * different job from a status pill and should look different from one.
 *
 * `onPress` is optional — omit it to render a purely visual chip (e.g. a
 * read-only status indicator driven by some other control), pass it to
 * make the chip itself the tappable picker control. When present, the
 * chip gets a real button role/state and a `hitSlop` so its 24pt visible
 * height still meets the 44pt minimum tap target (§9's HIG citation)
 * without changing its on-screen size.
 */
export function SelectableChip({
  label,
  selected,
  onPress,
  className = '',
}: {
  label: string;
  selected: boolean;
  onPress?: () => void;
  className?: string;
}) {
  const chip = (
    <View
      className={`h-6 items-center justify-center self-start rounded-full px-2.5 ${
        selected ? 'border-2 border-accent-600 bg-surface dark:border-accent-500' : 'bg-surface-sunken'
      } ${className}`}
    >
      <AppText variant="label" className={selected ? 'text-accent-600 dark:text-accent-500' : 'text-text-secondary'}>
        {label}
      </AppText>
    </View>
  );

  if (!onPress) return chip;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={10}
    >
      {chip}
    </Pressable>
  );
}

/**
 * "Brand emphasis pill" — DESIGN-SYSTEM.md §7.8's new variant. Crimson,
 * distinct from status pills — "New," "Featured," "Certificate earned"
 * only. If shown alongside a status pill on the same row, this goes first
 * (leading), the status pill trails.
 */
export function BrandEmphasisPill({ label, className = '' }: { label: string; className?: string }) {
  return (
    <View
      className={`h-6 items-center justify-center self-start rounded-full bg-crimson-100 px-2.5 dark:bg-crimson-600/[0.12] ${className}`}
    >
      {/* §2.4's dark-mode pill rule (100->12%-opacity 500 fill, 700->500
          text — deep text goes muddy on black) isn't written for crimson
          explicitly since it only has 4 defined steps, but the same
          reasoning applies 1:1 with crimson's own mid-tone (600) standing
          in for the missing 500 step. */}
      <AppText variant="label" className="text-crimson-700 dark:text-crimson-600">
        {label}
      </AppText>
    </View>
  );
}
