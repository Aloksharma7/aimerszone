import { Pressable, ScrollView, View } from 'react-native';

import { AppText } from './text';

export type SegmentedControlProps = {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
};

/** DESIGN-SYSTEM.md §4.2 — radius-full track, e.g. My Courses' Active/Completed filter. Fixed set, fits on one line. */
export function SegmentedControl({ options, value, onChange, className = '' }: SegmentedControlProps) {
  return (
    <View className={`flex-row rounded-full bg-surface-sunken p-1 ${className}`}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            // The track's visible height (~32-36pt with this padding) is
            // under the 44pt minimum tap target — hitSlop makes up the
            // difference without changing the track's compact look.
            hitSlop={6}
            className={`flex-1 items-center rounded-full py-2 ${selected ? 'bg-accent-600 dark:bg-accent-500' : ''}`}
          >
            <AppText variant="label" className={selected ? 'text-text-on-accent' : 'text-text-secondary'}>
              {option}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export type ChipTabsProps = {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
};

/**
 * DESIGN-SYSTEM.md §8.3's persistent course-workspace sub-nav —
 * horizontally-scrollable single-select chip row. Unlike SegmentedControl,
 * this is for an open-ended/scrollable set (Overview - Syllabus - Classes -
 * Recordings - Resources - Tests - Announcements).
 */
export function ChipTabs({ options, value, onChange, className = '' }: ChipTabsProps) {
  return (
    // A horizontal ScrollView given `style={{height}}` directly (with no
    // wrapping View) doesn't reliably respect that height as a flex child
    // in a column layout — confirmed on-device: the row rendered ~400pt
    // tall (and its touch area along with it) until wrapped in a plain
    // View, which is the fix here. The View carries the fixed height and
    // the caller's spacing `className` (e.g. "py-3"/"mb-3"/"pt-4"); the
    // ScrollView just fills it. 64pt safely fits every real caller's
    // combination of that padding plus the 36pt chip itself.
    <View style={{ height: 64 }} className={className}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8, alignItems: 'center' }}
      >
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              // h-9 (36pt) is under the 44pt minimum tap target — hitSlop
              // closes the gap without growing the chip itself.
              hitSlop={4}
              className={`h-9 items-center justify-center rounded-full px-4 ${
                selected ? 'bg-accent-600 dark:bg-accent-500' : 'bg-surface-sunken'
              }`}
            >
              <AppText variant="label" className={selected ? 'text-text-on-accent' : 'text-text-secondary'}>
                {option}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
