import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { useTeacherBatchTestsQuery } from '@/hooks/use-teacher-batches';
import { API_ERROR_CODES } from '@/lib/api/contracts';
import { formatDate } from '@/lib/data/format';
import type { StatusTone } from '@/components/ui/badge';
import type { TeacherTestSummary } from '@/types/lms';

const STATUS_TONE: Record<TeacherTestSummary['status'], StatusTone> = {
  open: 'success',
  scheduled: 'warning',
  closed: 'info',
  result_released: 'info',
};

const STATUS_LABEL: Record<TeacherTestSummary['status'], string> = {
  open: 'Open',
  scheduled: 'Scheduled',
  closed: 'Closed',
  result_released: 'Results released',
};

/**
 * Tests — read-only, reached from the batch detail's "Tests" stat cell.
 * `Teacher\TestController::forBatch()`'s `summary()` shape at minimum
 * (title + `submissions_count`), plus the schedule/attempts fields it also
 * returns. No create/edit action, and deliberately no navigation into a
 * results/grading screen — `TestController::results()` is a separate,
 * larger scope (per-student outcomes, grading) this screen doesn't attempt;
 * building/publishing a test stays a desktop-only task per this app's
 * "authoring stays desktop" judgment.
 */
export default function TeacherBatchTestsScreen() {
  const router = useRouter();
  const { batchId } = useLocalSearchParams<{ batchId: string }>();
  const tests = useTeacherBatchTestsQuery(batchId);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Tests" onBack={() => router.back()} />

      {tests.isPending ? (
        <View style={{ gap: 8 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : tests.isError ? (
        tests.error.code === API_ERROR_CODES.notFound ? (
          <EmptyState icon="edit-3" title="Batch not found" description="This batch doesn't exist or isn't assigned to you." />
        ) : (
          <View className="flex-1 items-center justify-center px-8">
            <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
              {tests.error.message}
            </AppText>
            <Button label="Try again" onPress={() => tests.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
          </View>
        )
      ) : tests.data.length === 0 ? (
        <EmptyState icon="edit-3" title="No tests yet" description="Tests scheduled for this batch will appear here." />
      ) : (
        <FlashList<TeacherTestSummary>
          data={tests.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View className="h-px bg-border" />}
          renderItem={({ item }) => (
            <View className="min-h-[64px] justify-center border-b border-border py-3" style={{ gap: 6 }}>
              <View className="flex-row items-start justify-between" style={{ gap: 12 }}>
                <AppText variant="body-emphasis" className="flex-1" numberOfLines={2}>
                  {item.title}
                </AppText>
                <StatusPill label={STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />
              </View>
              <AppText variant="caption" className="text-text-secondary">
                {item.submissionsCount} submission{item.submissionsCount === 1 ? '' : 's'} · {item.durationMinutes} min · {item.attemptsAllowed}{' '}
                attempt{item.attemptsAllowed === 1 ? '' : 's'} allowed
              </AppText>
              {item.opensAt || item.closesAt ? (
                <AppText variant="caption" className="text-text-muted">
                  {item.opensAt ? `Opens ${formatDate(item.opensAt, { month: 'short', day: 'numeric' })}` : null}
                  {item.opensAt && item.closesAt ? ' · ' : null}
                  {item.closesAt ? `Closes ${formatDate(item.closesAt, { month: 'short', day: 'numeric' })}` : null}
                </AppText>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}
