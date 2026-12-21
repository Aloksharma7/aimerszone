import { View } from 'react-native';

export type ProgressBarProps = {
  /** 0-100 */
  percent: number;
  className?: string;
};

/** Linear progress track — `surface-sunken` base, `accent-600` fill, `radius-full`. Used for course-card/recording progress. */
export function ProgressBar({ percent, className = '' }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View className={`h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken ${className}`}>
      <View className="h-full rounded-full bg-accent-600 dark:bg-accent-500" style={{ width: `${clamped}%` }} />
    </View>
  );
}
