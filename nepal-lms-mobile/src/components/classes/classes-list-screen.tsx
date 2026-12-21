import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { LiveBadge } from '@/components/ui/live-badge';
import { ChipTabs } from '@/components/ui/segmented-control';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { useTeacherClassesQuery } from '@/hooks/use-teacher-classes';
import { formatDate, formatTime } from '@/lib/data/format';
import type { TeacherClassSession } from '@/types/lms';

const FILTERS = ['All', 'Scheduled', 'Live', 'Completed', 'Rescheduled', 'Cancelled'] as const;
type Filter = (typeof FILTERS)[number];

const FILTER_TO_STATUS: Record<Filter, string | undefined> = {
  All: undefined,
  Scheduled: 'scheduled',
  Live: 'live',
  Completed: 'completed',
  Rescheduled: 'rescheduled',
  Cancelled: 'cancelled',
};

/** `ClassSessionStatus` -> the status pill shown for a row when it's not `live` (which gets `LiveBadge` instead) and not `scheduled` (whose time caption already carries the meaning). */
function statusPill(status: TeacherClassSession['status']) {
  if (status === 'cancelled') return <StatusPill label="Cancelled" tone="danger" />;
  if (status === 'rescheduled') return <StatusPill label="Rescheduled" tone="warning" />;
  if (status === 'completed') return <StatusPill label="Completed" tone="info" />;
  return null;
}

export type ClassesListScreenProps = {
  /** Route to the single-class creation form, e.g. `/(teacher)/classes/new`. */
  newHref: Href;
  /** Route to the recurring-classes creation form, e.g. `/(teacher)/classes/recurring`. */
  recurringHref: Href;
  /** Builds the detail route for one row's session id, e.g. `` (id) => `/(teacher)/classes/${id}` ``. */
  detailHrefBuilder: (sessionId: string) => Href;
};

/**
 * Classes list — `GET /teacher/classes` (`ClassSessionController::index()`),
 * filterable by `status`, paginated. FAB opens a small sheet choosing
 * between the two creation flows this backend supports: a single class or
 * a bulk recurring schedule.
 *
 * Portal-agnostic: every navigation target is passed in by the caller
 * rather than hardcoded, so both `(teacher)/classes/index.tsx` and
 * `(admin)/classes/index.tsx` can render this with their own route
 * prefixes. This works for Admin because `EnsureRole` (role:teacher)
 * explicitly bypasses for `$user->isAdmin()`, and
 * `AccessGuard::taughtBatchIds()` returns every batch id for an admin —
 * the same `GET /teacher/classes` call this screen makes shows every
 * batch's classes institution-wide when called as an admin, not an empty
 * list.
 */
export function ClassesListScreen({ newHref, recurringHref, detailHrefBuilder }: ClassesListScreenProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('All');
  const [sheetOpen, setSheetOpen] = useState(false);
  const classes = useTeacherClassesQuery({ status: FILTER_TO_STATUS[filter] });

  const rows = classes.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Classes" onBack={() => router.back()} />
      <ChipTabs options={[...FILTERS]} value={filter} onChange={(value) => setFilter(value as Filter)} className="py-3" />

      {classes.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : classes.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {classes.error.message}
          </AppText>
          <Button label="Try again" onPress={() => classes.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState icon="calendar" title="No classes" description="Classes matching this filter will show up here." />
      ) : (
        <FlashList<TeacherClassSession>
          data={rows}
          keyExtractor={(session) => session.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 96 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (classes.hasNextPage && !classes.isFetchingNextPage) void classes.fetchNextPage();
          }}
          ListFooterComponent={classes.isFetchingNextPage ? <ListRowSkeleton /> : null}
          renderItem={({ item }) => (
            <Card variant="standard" onPress={() => router.push(detailHrefBuilder(item.id))}>
              <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <View className="flex-row items-center" style={{ gap: 8 }}>
                    <AppText variant="body-emphasis" numberOfLines={1}>
                      {item.title}
                    </AppText>
                    {item.status === 'live' ? <LiveBadge /> : null}
                  </View>
                  <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                    {item.batchTitle} · {item.studentsCount} students
                  </AppText>
                  <AppText variant="caption" className="mt-0.5 text-text-muted" numberOfLines={1}>
                    {formatDate(item.startsAt)} · {formatTime(item.startsAt)}–{formatTime(item.endsAt)}
                  </AppText>
                </View>
                {statusPill(item.status)}
              </View>
              {item.attendanceState === 'pending' && item.status === 'completed' ? (
                <AppText variant="caption" className="mt-2 text-warning-700 dark:text-warning-500">
                  Attendance not finalized
                </AppText>
              ) : null}
            </Card>
          )}
        />
      )}

      <Fab onPress={() => setSheetOpen(true)} accessibilityLabel="Schedule a class" />

      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)}>
        <AppText variant="heading-sm" className="mb-4">
          Schedule a class
        </AppText>
        <Button
          label="Single class"
          onPress={() => {
            setSheetOpen(false);
            router.push(newHref);
          }}
        />
        <Button
          label="Recurring classes"
          variant="secondary"
          className="mt-3"
          onPress={() => {
            setSheetOpen(false);
            router.push(recurringHref);
          }}
        />
      </BottomSheet>
    </View>
  );
}
