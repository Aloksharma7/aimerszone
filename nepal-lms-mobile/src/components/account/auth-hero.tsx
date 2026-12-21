import { Image } from 'expo-image';
import { View } from 'react-native';

import { AppText } from '@/components/ui/text';

const LOGO = require('../../../assets/brand/logo-512.png');

export type AuthHeroProps = {
  title: string;
  subtitle?: string;
};

/**
 * DESIGN-SYSTEM.md §5.1 "In-app placement" — the one screen category where
 * the full, detailed brand mark (not a simplified icon) is correct: a
 * deliberate, unhurried brand moment. ~96pt, centered above the heading.
 */
export function AuthHero({ title, subtitle }: AuthHeroProps) {
  return (
    <View className="mb-8 items-center">
      <Image source={LOGO} style={{ width: 96, height: 96 }} contentFit="contain" />
      <AppText variant="heading-lg" className="mt-4 text-center">
        {title}
      </AppText>
      {subtitle ? (
        <AppText variant="body" className="mt-1 text-center text-text-secondary">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}
