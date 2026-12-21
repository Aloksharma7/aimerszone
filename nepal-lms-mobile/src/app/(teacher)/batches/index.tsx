import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { ProgressBar } from '@/components/courses/progress-bar';
import { useTeacherBatchListQuery } from '@/hooks/use-teacher-batches';
import { formatDate } from '@/lib/data/format';
import type { TeacherBatchSummary } from '@/types/lms';

/**
 * Batches list — `GET /teacher/batches` (`Teacher\BatchController::index()`),
 * paginated. Mirrors the "My batches" card built for the Dashboard
 * (`(teacher)/index.tsx`) exactly, just for the teacher's full batch roster
 * rather than a 3-row preview.
 */
export default function TeacherBatchesScreen() {
  const router = useRouter();
  const batches = useTeacherBatchListQuery();

  const rows = batches.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Batches" onBack={() => router.back()} />

      {batches.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : batches.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {batches.error.message}
          </AppText>
          <Button label="Try again" onPress={() => batches.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState icon="users" title="No assigned batches" description="Batches assigned to you will show up here." />
      ) : (
        <FlashList<TeacherBatchSummary>
          data={rows}
          keyExtractor={(batch) => batch.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (batches.hasNextPage && !batches.isFetchingNextPage) void batches.fetchNextPage();
          }}
          ListFooterComponent={batches.isFetchingNextPage ? <ListRowSkeleton /> : null}
          renderItem={({ item }) => (
            <Card variant="standard" onPress={() => router.push(`/(teacher)/batches/${item.id}` as never)}>
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.batchTitle}
                  </AppText>
                  <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                    {item.courseTitle}
                  </AppText>
                </View>
                <AppText variant="caption" numeric>
                  {item.studentsCount} students
                </AppText>
              </View>
              <AppText variant="caption" className="mt-3 text-text-secondary" numberOfLines={1}>
                {item.scheduleSummary}
              </AppText>
              {item.nextClassAt ? (
                <AppText variant="caption" className="mt-1 text-text-muted" numberOfLines={1}>
                  Next: {item.nextClassLabel ?? 'Class'} · {formatDate(item.nextClassAt, { month: 'short', day: 'numeric' })}
                </AppText>
              ) : null}
              <View className="mt-3 flex-row items-center" style={{ gap: 10 }}>
                <View className="flex-1">
                  <ProgressBar percent={item.syllabusProgressPercent} />
                </View>
                <AppText variant="caption" numeric>
                  {item.syllabusProgressPercent}%
                </AppText>
              </View>
            </Card>
          )}
        />
      )}
    </View>
  );
}
