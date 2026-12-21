import { useColorScheme, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';

export type ProgressRingProps = {
  /** 0-100 */
  percent: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
};

/**
 * DESIGN-SYSTEM.md §8.3.1's Course Overview hero — a ring reads as "the one
 * headline number" more clearly than a bar at a glance. `react-native-svg`
 * doesn't take a NativeWind `className` for its stroke colors, so the track
 * color is read from the `COLORS` token re-export (theme.ts) keyed off the
 * OS color scheme directly, mirroring how other non-className native
 * contexts (StatusBar, splash) already do this per theme.ts's own doc
 * comment.
 */
export function ProgressRing({ percent, size = 132, strokeWidth = 12, className = '' }: ProgressRingProps) {
  const scheme = useColorScheme();
  const palette = scheme === 'dark' ? COLORS.dark : COLORS.light;
  const accent = scheme === 'dark' ? COLORS.accent[500] : COLORS.accent[600];

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <View style={{ width: size, height: size }} className={`items-center justify-center ${className}`}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={palette.surfaceSunken} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={accent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          fill="none"
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <AppText variant="display" numeric>
        {Math.round(clamped)}%
      </AppText>
    </View>
  );
}
