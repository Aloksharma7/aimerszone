import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { RefreshControl, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useTeacherAttendanceOverviewQuery } from '@/hooks/use-teacher-attendance';
import { formatDate, formatTime } from '@/lib/data/format';
import type { TeacherAttendanceSessionRow } from '@/types/lms';

function StatCell({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-1 items-center justify-center px-2 py-3">
      <AppText variant="heading" numeric>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5 text-center">
        {label}
      </AppText>
    </View>
  );
}

/**
 * Attendance overview — `GET /teacher/attendance` (`AttendanceController::index()`):
 * every past class with its register status (`pending`/`finalized`), oldest
 * first, plus the `metrics` strip. Tapping any row opens that session's
 * register — a finalized one opens read-only-until-reopened, matching how
 * `[sessionId].tsx` gates its Save/Finalize actions.
 */
export default function TeacherAttendanceOverviewScreen() {
  const router = useRouter();
  const overview = useTeacherAttendanceOverviewQuery();

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Attendance" onBack={() => router.back()} />

      {overview.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : overview.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {overview.error.message}
          </AppText>
          <Button label="Try again" onPress={() => overview.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<TeacherAttendanceSessionRow>
          data={overview.data.sessions}
          keyExtractor={(row) => row.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl refreshing={overview.isRefetching} onRefresh={() => overview.refetch()} tintColor={COLORS.accent[600]} />
          }
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={
            <View className="mb-4 flex-row items-stretch rounded-md border border-border bg-surface">
              <StatCell label="Awaiting" value={overview.data.metrics.awaiting} />
              <View className="w-px bg-border" />
              <StatCell label="Finalized this week" value={overview.data.metrics.finalizedThisWeek} />
              <View className="w-px bg-border" />
              <StatCell label="Assigned students" value={overview.data.metrics.assignedStudents} />
            </View>
          }
          ListEmptyComponent={
            <EmptyState icon="check-square" title="No classes to register" description="Past classes needing an attendance register will show up here." />
          }
          renderItem={({ item }) => (
            <Card variant="standard" onPress={() => router.push(`/(teacher)/attendance/${item.id}` as never)}>
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.title}
                  </AppText>
                  <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                    {item.batchTitle} · {item.studentsCount} students
                  </AppText>
                  <AppText variant="caption" className="mt-0.5 text-text-muted" numberOfLines={1}>
                    {formatDate(item.startsAt)} · {formatTime(item.startsAt)}
                  </AppText>
                </View>
                <StatusPill
                  label={item.status === 'finalized' ? 'Finalized' : 'Pending'}
                  tone={item.status === 'finalized' ? 'success' : 'warning'}
                />
              </View>
            </Card>
          )}
        />
      )}
    </View>
  );
}
