import { Feather } from '@expo/vector-icons';
import { Slot, useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChipTabs } from '@/components/ui/segmented-control';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { CourseThumbnail } from '@/components/courses/course-thumbnail';
import { useEnrollmentQuery } from '@/hooks/use-courses';
import { useThemeColors } from '@/hooks/use-theme-colors';

// Matches app-bar.tsx's own corrected ICON_SIZE — DESIGN-SYSTEM.md §5's
// "22pt standalone" rule for a secondary tappable icon (back chevron, Help
// button), previously 24pt/20pt here (two more one-off numbers for the same
// role the shared app bar already fixed).
const ICON_SIZE = 22;

const SECTIONS = [
  { label: 'Overview', segment: '' },
  { label: 'Syllabus', segment: 'syllabus' },
  { label: 'Classes', segment: 'classes' },
  { label: 'Recordings', segment: 'recordings' },
  { label: 'Resources', segment: 'resources' },
  { label: 'Tests', segment: 'tests' },
  { label: 'Announcements', segment: 'announcements' },
] as const;

/**
 * DESIGN-SYSTEM.md §8.3 — the persistent course-workspace shell. Replaces
 * the old icon-tile grid entirely: a persistent header (course identity +
 * back + Help) and a persistent horizontally-scrollable chip sub-nav sit
 * above a `<Slot />` so the "which course am I in" context never
 * disappears between sub-screens. Course identity (thumbnail/title/batch)
 * is wired to `GET /student/courses/{enrollmentId}` via `useEnrollmentQuery`
 * — every sub-screen shares this one cached fetch (same query key) rather
 * than each re-fetching it.
 */
export default function CourseWorkspaceLayout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const pathname = usePathname();
  const enrollment = useEnrollmentQuery(enrollmentId);
  const { textPrimary, textSecondary } = useThemeColors();

  const activeSegment = pathname.split('/').pop() === enrollmentId ? '' : (pathname.split('/').pop() ?? '');
  const activeLabel = SECTIONS.find((section) => section.segment === activeSegment)?.label ?? 'Overview';

  return (
    <View className="flex-1 bg-background">
      <View style={{ paddingTop: insets.top }} className="border-b border-border bg-surface px-5">
        <View className="h-14 flex-row items-center">
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back"
            className="mr-2 h-11 w-11 items-center justify-center"
          >
            <Feather name="chevron-left" size={ICON_SIZE} color={textPrimary} />
          </Pressable>
          {enrollment.isPending ? (
            <SkeletonBlock width={32} height={32} radius={8} />
          ) : (
            <CourseThumbnail uri={enrollment.data?.course.thumbnailUrl} width={32} radius={8} />
          )}
          <View className="ml-3 flex-1">
            {enrollment.isPending ? (
              <View style={{ gap: 4 }}>
                <SkeletonBlock width="70%" height={14} />
                <SkeletonBlock width="45%" height={11} />
              </View>
            ) : enrollment.isError ? (
              <AppText variant="caption" className="text-danger-700" numberOfLines={1}>
                {enrollment.error.message}
              </AppText>
            ) : (
              <>
                <AppText variant="heading-sm" numberOfLines={1}>
                  {enrollment.data.course.shortTitle ?? enrollment.data.course.title}
                </AppText>
                <AppText variant="caption" numberOfLines={1}>
                  {enrollment.data.batch.title}
                </AppText>
              </>
            )}
          </View>
          <Pressable
            onPress={() => router.push({ pathname: '/(student)/support', params: { enrollmentId } })}
            accessibilityRole="button"
            accessibilityLabel="Help"
            className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface"
          >
            <Feather name="help-circle" size={ICON_SIZE} color={textSecondary} />
          </Pressable>
        </View>
      </View>

      <ChipTabs
        options={SECTIONS.map((section) => section.label)}
        value={activeLabel}
        onChange={(label) => {
          const section = SECTIONS.find((item) => item.label === label);
          if (!section) return;
          const target = section.segment
            ? `/(student)/course/${enrollmentId}/${section.segment}`
            : `/(student)/course/${enrollmentId}`;
          router.replace(target as never);
        }}
        className="border-b border-border bg-surface py-2"
      />

      <View className="flex-1">
        <Slot />
      </View>
    </View>
  );
}
