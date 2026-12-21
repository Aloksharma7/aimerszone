import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { COLORS } from '@/constants/theme';
import { IMAGE_PLACEHOLDER_BLURHASH } from '@/constants/config';

export type AvatarSize = 32 | 40 | 96;

export type AvatarProps = {
  uri?: string;
  name: string;
  size?: AvatarSize;
  className?: string;
};

const TINTS: { bg: string; fg: string }[] = [
  { bg: COLORS.accent[100], fg: COLORS.accent[700] },
  { bg: COLORS.accent[200], fg: COLORS.accent[700] },
  { bg: COLORS.accent[300], fg: COLORS.accent[700] },
];

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return `${first}${last}`.toUpperCase();
}

function tintForId(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return TINTS[hash % TINTS.length];
}

/** DESIGN-SYSTEM.md §5 — circular, three fixed sizes, deterministic-tint initials fallback (never a flat gray circle). */
export function Avatar({ uri, name, size = 40, className = '' }: AvatarProps) {
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={dimension}
        className={className}
        contentFit="cover"
        placeholder={{ blurhash: IMAGE_PLACEHOLDER_BLURHASH }}
        transition={150}
      />
    );
  }

  const tint = tintForId(name || 'user');
  const fontSize = size >= 96 ? 32 : size >= 40 ? 15 : 12;

  return (
    <View style={[dimension, { backgroundColor: tint.bg }]} className={`items-center justify-center ${className}`}>
      <Text style={{ fontSize, color: tint.fg, fontWeight: '600' }}>{initialsFor(name)}</Text>
    </View>
  );
}
