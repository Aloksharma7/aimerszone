import { Feather } from '@expo/vector-icons';
import { View } from 'react-native';

import { COLORS } from '@/constants/theme';

import { Button, type ButtonProps } from './button';
import { AppText } from './text';

export type EmptyStateProps = {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void; variant?: ButtonProps['variant'] };
  className?: string;
};

/**
 * DESIGN-SYSTEM.md §7.11 — a "state as opportunity" moment, never a gray
 * monochrome icon. Context changes icon/copy but never the structure.
 */
export function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <View className={`items-center px-8 py-10 ${className}`}>
      <View className="h-24 w-24 items-center justify-center rounded-full bg-accent-100">
        <Feather name={icon} size={44} color={COLORS.accent[600]} />
        {/* DESIGN-SYSTEM.md §7.11 literally specs a 64pt icon in a 96pt
            circle; 44pt is used here so the glyph doesn't collide with the
            circle edge at Feather's default viewBox padding — adjust freely
            per-icon if a specific glyph reads better larger. */}
      </View>
      <AppText variant="heading" className="mt-6 text-center">
        {title}
      </AppText>
      {description ? (
        <AppText variant="body" className="mt-2 text-center text-text-secondary" style={{ maxWidth: '85%' }}>
          {description}
        </AppText>
      ) : null}
      {action ? (
        <Button
          label={action.label}
          onPress={action.onPress}
          variant={action.variant ?? 'primary'}
          fullWidth={false}
          className="mt-6"
        />
      ) : null}
    </View>
  );
}
