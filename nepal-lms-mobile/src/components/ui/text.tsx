import { Text as RNText } from 'react-native';
import type { TextProps as RNTextProps } from 'react-native';

/**
 * DESIGN-SYSTEM.md §3.1's type scale, pre-wired to the right font family +
 * weight per variant so a screen never has to remember which of the two
 * families/weights a given size needs. Always use this instead of a bare
 * `<Text>` for anything user-visible.
 *
 * `numeric` sets `fontVariant: ['tabular-nums']` — pass it for any money
 * amount, percentage, or count per §3.1's non-negotiable rule.
 */
export type TextVariant =
  | 'display-lg'
  | 'display'
  | 'heading-lg'
  | 'heading'
  | 'heading-sm'
  | 'body-lg'
  | 'body'
  | 'body-emphasis'
  | 'caption'
  | 'label'
  | 'overline';

const VARIANT_CLASSNAMES: Record<TextVariant, string> = {
  'display-lg': 'font-jakarta-bold text-display-lg text-text-primary',
  display: 'font-jakarta-bold text-display text-text-primary',
  'heading-lg': 'font-jakarta-bold text-heading-lg text-text-primary',
  heading: 'font-jakarta-semibold text-heading text-text-primary',
  'heading-sm': 'font-jakarta-semibold text-heading-sm text-text-primary',
  'body-lg': 'font-inter-regular text-body-lg text-text-primary',
  body: 'font-inter-regular text-body text-text-primary',
  'body-emphasis': 'font-inter-semibold text-body-emphasis text-text-primary',
  caption: 'font-inter-regular text-caption text-text-secondary',
  label: 'font-inter-semibold text-label text-text-primary',
  overline: 'font-inter-bold text-overline uppercase tracking-wide text-text-muted',
};

export type AppTextProps = RNTextProps & {
  variant?: TextVariant;
  numeric?: boolean;
  className?: string;
};

export function AppText({ variant = 'body', numeric = false, className = '', style, ...props }: AppTextProps) {
  return (
    <RNText
      className={`${VARIANT_CLASSNAMES[variant]} ${className}`}
      style={[numeric ? { fontVariant: ['tabular-nums'] } : undefined, style]}
      {...props}
    />
  );
}
