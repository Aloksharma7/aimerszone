import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { View } from 'react-native';

import { COLORS } from '@/constants/theme';
import { IMAGE_PLACEHOLDER_BLURHASH } from '@/constants/config';

export type CourseThumbnailProps = {
  uri: string | undefined;
  /**
   * Fixed width in pt — height is derived at the 4:3 ratio DESIGN-SYSTEM.md
   * §5 specs for course/recording thumbnails. Omit to instead fill the
   * parent's width (pair with a `className` like `w-full`) while still
   * holding the 4:3 ratio via `aspectRatio` — used by the Recordings grid,
   * where each cell's width is layout-driven, not a known constant.
   */
  width?: number;
  radius?: number;
  className?: string;
};

/**
 * DESIGN-SYSTEM.md §5 — 4:3 thumbnail, `radius-sm` corners, `expo-image`
 * with `contentFit="cover"` + blurhash placeholder. Fallback when no
 * thumbnail exists: a flat `accent-100` tile with a centered Feather icon —
 * never a gray "no image" box.
 */
export function CourseThumbnail({ uri, width, radius = 12, className = '' }: CourseThumbnailProps) {
  const dimensionStyle = width !== undefined ? { width, height: Math.round((width * 3) / 4) } : { aspectRatio: 4 / 3, width: '100%' as const };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[dimensionStyle, { borderRadius: radius }]}
        className={className}
        contentFit="cover"
        placeholder={{ blurhash: IMAGE_PLACEHOLDER_BLURHASH }}
        transition={150}
      />
    );
  }

  return (
    <View style={[dimensionStyle, { borderRadius: radius }]} className={`items-center justify-center bg-accent-100 ${className}`}>
      <Feather name="book-open" size={22} color={COLORS.accent[600]} />
    </View>
  );
}
