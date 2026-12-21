import { Feather } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { showToast } from '@/components/ui/toast';
import { AppText } from '@/components/ui/text';
import { useCourseTestsQuery } from '@/hooks/use-courses';
import { useThemeColors } from '@/hooks/use-theme-colors';
import type { TestSummary } from '@/types/lms';

type Row = { type: 'header'; key: string; label: string } | { type: 'test'; key: string; test: TestSummary; group: 'available' | 'completed' | 'locked' };

function groupFor(test: TestSummary): 'available' | 'completed' | 'locked' {
  if (test.status === 'scheduled') return 'locked';
  if (test.status === 'open') return 'available';
  return 'completed'; // closed | result_released
}

const GROUP_LABEL: Record<'available' | 'completed' | 'locked', string> = {
  available: 'AVAILABLE',
  completed: 'COMPLETED',
  locked: 'LOCKED',
};

/**
 * Tests — DESIGN-SYSTEM.md §8.3.6. Available / Completed / Locked grouped
 * rows (empty groups collapse). The actual attempt-taking flow
 * (`GET /tests/{test}/launch`, starting/submitting an attempt,
 * `GET /attempts/{attempt}/result`) has no screen anywhere in this app's
 * route tree yet — a genuinely separate, larger feature area beyond this
 * screen's list/status-display scope — so "Start" and a completed row's tap
 * surface an honest "coming soon" toast instead of navigating to a route
 * that doesn't exist.
 */
export default function CourseTestsScreen() {
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const tests = useCourseTestsQuery(enrollmentId);
  const { textMuted } = useThemeColors();

  const rows = useMemo<Row[]>(() => {
    if (!tests.data) return [];
    const order: ('available' | 'completed' | 'locked')[] = ['available', 'completed', 'locked'];
    const grouped = new Map<'available' | 'completed' | 'locked', TestSummary[]>();
    for (const test of tests.data) {
      const group = groupFor(test);
      grouped.set(group, [...(grouped.get(group) ?? []), test]);
    }
    return order.flatMap((group) => {
      const items = grouped.get(group);
      if (!items || items.length === 0) return [];
      return [
        { type: 'header' as const, key: `header-${group}`, label: GROUP_LABEL[group] },
        ...items.map((test) => ({ type: 'test' as const, key: `test-${test.id}`, test, group })),
      ];
    });
  }, [tests.data]);

  if (tests.isPending) {
    return (
      <View style={{ gap: 8 }} className="px-5 pt-4">
        <ListRowSkeleton />
        <ListRowSkeleton />
      </View>
    );
  }

  if (tests.isError) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <AppText variant="body" className="text-center text-danger-700">
          {tests.error.message}
        </AppText>
        <Button label="Try again" onPress={() => tests.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
      </View>
    );
  }

  if (rows.length === 0) {
    return <EmptyState icon="edit-3" title="No tests yet" description="Tests for this course will appear here once scheduled." />;
  }

  return (
    <FlashList<Row>
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.type}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
      renderItem={({ item }) =>
        item.type === 'header' ? (
          <AppText variant="overline" className="pb-1 pt-4">
            {item.label}
          </AppText>
        ) : (
          <Pressable
            onPress={() => showToast('Test attempts are coming soon.', 'info')}
            disabled={item.group === 'locked'}
            className={`min-h-[56px] flex-row items-center border-b border-border py-3 ${item.group === 'locked' ? 'opacity-50' : 'active:bg-surface-sunken'}`}
          >
            <View className="flex-1">
              <AppText variant="body-emphasis" numberOfLines={1}>
                {item.test.title}
              </AppText>
              <AppText variant="caption" className="mt-0.5">
                {item.group === 'completed'
                  ? item.test.score !== null
                    ? `${item.test.score}/${item.test.totalMarks}`
                    : 'Pending grade'
                  : `${item.test.durationMinutes} min · ${item.test.totalMarks} marks`}
              </AppText>
            </View>
            {item.group === 'available' ? (
              <Button label="Start" onPress={() => showToast('Test attempts are coming soon.', 'info')} fullWidth={false} />
            ) : item.group === 'completed' ? (
              <Feather name="chevron-right" size={18} color={textMuted} />
            ) : (
              <Feather name="lock" size={16} color={textMuted} />
            )}
          </Pressable>
        )
      }
    />
  );
}
