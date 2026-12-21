import type { Feather } from '@expo/vector-icons';
import { View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { EmptyState } from '@/components/ui/empty-state';

/**
 * Foundation-layer placeholder for a route that exists and is fully
 * navigable but has no real content/data-fetching yet — that's the next
 * phase's job (see BUILD-LOG-PHASE1.md's "where the placeholders are"
 * section). Built from the same shared component library real screens
 * will use, not raw text, so it already matches the design system visually.
 */
export function PlaceholderScreen({
  title,
  icon = 'layout',
  description = 'This screen is wired up and navigable — real content lands in the next build phase.',
  onBack,
}: {
  title: string;
  icon?: keyof typeof Feather.glyphMap;
  description?: string;
  onBack?: () => void;
}) {
  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title={title} onBack={onBack} />
      <EmptyState icon={icon} title={title} description={description} />
    </View>
  );
}
