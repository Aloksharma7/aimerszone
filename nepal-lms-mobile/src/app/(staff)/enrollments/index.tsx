import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ChipTabs } from '@/components/ui/segmented-control';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useStaffEnrollmentsQuery } from '@/hooks/use-staff-enrollments';
import { formatDate } from '@/lib/data/format';
import type { StaffEnrollmentStatus, StaffEnrollmentSummary } from '@/types/lms';

const STATUS_OPTIONS = ['All', 'Active', 'Pending', 'Paused', 'Expired', 'Cancelled'] as const;
type StatusOption = (typeof STATUS_OPTIONS)[number];

const STATUS_TO_QUERY: Record<StatusOption, string> = {
  All: '',
  Active: 'active',
  Pending: 'pending',
  Paused: 'paused',
  Expired: 'expired',
  Cancelled: 'cancelled',
};

const STATUS_TONE: Record<StaffEnrollmentStatus, StatusTone> = {
  active: 'success',
  pending: 'warning',
  paused: 'info',
  expired: 'danger',
  cancelled: 'danger',
};

const STATUS_LABEL: Record<StaffEnrollmentStatus, string> = {
  active: 'Active',
  pending: 'Pending',
  paused: 'Paused',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

/**
 * Enrollments list — `GET /staff/enrollments` (`Staff\EnrollmentController::index()`),
 * status-filterable, paginated via `FlashList` + `useInfiniteQuery`. Mirrors
 * the Batches list's structure (`(teacher)/batches/index.tsx`).
 */
export default function StaffEnrollmentsScreen() {
  const router = useRouter();
  const [statusOption, setStatusOption] = useState<StatusOption>('All');
  const enrollments = useStaffEnrollmentsQuery(STATUS_TO_QUERY[statusOption]);

  const rows = useMemo(() => enrollments.data?.pages.flatMap((page) => page.items) ?? [], [enrollments.data]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Enrollments" onBack={() => router.back()} />

      <ChipTabs options={[...STATUS_OPTIONS]} value={statusOption} onChange={(value) => setStatusOption(value as StatusOption)} className="mb-3 pt-4" />

      {enrollments.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : enrollments.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {enrollments.error.message}
          </AppText>
          <Button label="Try again" onPress={() => enrollments.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState icon="clipboard" title="No enrollments" description="Seats will show up here once students are enrolled." />
      ) : (
        <FlashList<StaffEnrollmentSummary>
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (enrollments.hasNextPage && !enrollments.isFetchingNextPage) void enrollments.fetchNextPage();
          }}
          ListFooterComponent={
            enrollments.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null
          }
          renderItem={({ item }) => (
            <Card variant="standard" onPress={() => router.push(`/(staff)/enrollments/${item.id}` as never)}>
              <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                <View className="flex-1">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.studentName}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                    {item.courseTitle} • {item.batchTitle}
                  </AppText>
                </View>
                <StatusPill label={STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />
              </View>
              {item.accessEndAt ? (
                <AppText variant="caption" className="mt-2 text-text-muted">
                  Access until {formatDate(item.accessEndAt)}
                </AppText>
              ) : null}
            </Card>
          )}
        />
      )}
    </View>
  );
}
