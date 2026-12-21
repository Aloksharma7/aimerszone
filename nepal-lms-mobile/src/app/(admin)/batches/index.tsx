import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip, StatusPill, type StatusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ProgressBar } from '@/components/courses/progress-bar';
import { ChipTabs } from '@/components/ui/segmented-control';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { InputField } from '@/components/ui/input';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useAdminBatchesQuery, useRestoreAdminBatchMutation } from '@/hooks/use-admin-batches';
import { useAdminCoursesQuery } from '@/hooks/use-admin-courses';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { AdminBatch } from '@/types/lms';

const STATUS_OPTIONS = ['All', 'Draft', 'Open', 'Ongoing', 'Completed', 'Closed', 'Cancelled', 'Archived'] as const;
type StatusOption = (typeof STATUS_OPTIONS)[number];

const STATUS_TO_QUERY: Record<StatusOption, string> = {
  All: '',
  Draft: 'draft',
  Open: 'open',
  Ongoing: 'ongoing',
  Completed: 'completed',
  Closed: 'closed',
  Cancelled: 'cancelled',
  Archived: 'archived',
};

const STATUS_TONE: Record<string, StatusTone> = {
  draft: 'info',
  open: 'success',
  ongoing: 'success',
  completed: 'info',
  closed: 'warning',
  cancelled: 'danger',
};

/** Debounces the raw text so a keystroke doesn't re-filter on every character. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * Batches list — `GET /admin/batches` (`Admin\BatchController::index()`),
 * status- and course-filterable, paginated via `FlashList` +
 * `useInfiniteQuery`. Mirrors the Courses list's structure exactly
 * (`(admin)/courses/index.tsx`), with one deliberate difference: the
 * search box here filters client-side over whatever's already loaded —
 * `BatchController::index()` has no `?q=` param the way `CourseController`
 * does, so there's no server search to wire up.
 *
 * "Archived" is `?status=archived`, a different concept from the
 * `AdminBatchStatus` values also accepted under the same param — a
 * soft-deleted batch, not a `BatchStatus` case (there is no such case).
 * `show()`/`update()` both resolve against the non-trashed scope, so an
 * archived row shows an inline "Restore" action instead of navigating to a
 * detail screen that would 404 — same fix the Courses list uses.
 */
export default function AdminBatchesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusOption, setStatusOption] = useState<StatusOption>('All');
  const [courseId, setCourseId] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim().toLowerCase(), 300);
  // First page only, used purely for the filter-chip row below — see
  // `CoursePickerSheet`'s matching comment in `admin-batch-form.tsx`.
  const courseOptions = useAdminCoursesQuery('', '', '');
  const batches = useAdminBatchesQuery(STATUS_TO_QUERY[statusOption], courseId);
  const restoreBatch = useRestoreAdminBatchMutation();
  const [restoringId, setRestoringId] = useState<string | null>(null);

  async function handleRestore(batch: AdminBatch) {
    setRestoringId(batch.id);
    try {
      const result = await restoreBatch.mutateAsync(batch.id);
      showToast(result.message, 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    } finally {
      setRestoringId(null);
    }
  }

  const allRows = useMemo(() => batches.data?.pages.flatMap((page) => page.items) ?? [], [batches.data]);
  const rows = useMemo(
    () =>
      debouncedSearch
        ? allRows.filter(
            (batch) =>
              batch.title.toLowerCase().includes(debouncedSearch) ||
              batch.courseTitle.toLowerCase().includes(debouncedSearch) ||
              batch.teacherNames.some((name) => name.toLowerCase().includes(debouncedSearch)),
          )
        : allRows,
    [allRows, debouncedSearch],
  );
  const courseRows = courseOptions.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Batches" onBack={() => router.back()} />

      <View className="px-5 pb-3 pt-4">
        <InputField placeholder="Filter by title, course, or teacher" value={search} onChangeText={setSearch} returnKeyType="search" autoCorrect={false} />
      </View>
      <ChipTabs options={[...STATUS_OPTIONS]} value={statusOption} onChange={(value) => setStatusOption(value as StatusOption)} className="mb-2" />

      {courseRows.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }} className="mb-3">
          <SelectableChip label="All courses" selected={courseId === ''} onPress={() => setCourseId('')} />
          {courseRows.map((course) => (
            <SelectableChip key={course.id} label={course.title} selected={courseId === course.id} onPress={() => setCourseId(course.id)} />
          ))}
        </ScrollView>
      ) : null}

      {batches.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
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
        <EmptyState
          icon="calendar"
          title="No batches found"
          description={debouncedSearch || statusOption !== 'All' || courseId ? 'Try a different filter.' : 'Batches you create will show up here.'}
          action={debouncedSearch ? { label: 'Clear search', onPress: () => setSearch('') } : undefined}
        />
      ) : (
        <FlashList<AdminBatch>
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 96 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (batches.hasNextPage && !batches.isFetchingNextPage) void batches.fetchNextPage();
          }}
          ListFooterComponent={batches.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null}
          renderItem={({ item }) => {
            const isArchivedView = statusOption === 'Archived';
            const percent = item.capacity > 0 ? Math.min(100, (item.studentsCount / item.capacity) * 100) : 0;
            return (
              <Card variant="standard" onPress={isArchivedView ? undefined : () => router.push(`/(admin)/batches/${item.id}` as never)}>
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <AppText variant="body-emphasis" numberOfLines={1}>
                      {item.title}
                    </AppText>
                    <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                      {item.courseTitle}
                    </AppText>
                    <AppText variant="caption" className="mt-0.5 text-text-muted" numberOfLines={1}>
                      {item.teacherNames.length > 0 ? item.teacherNames.join(', ') : 'No teacher assigned'}
                    </AppText>
                  </View>
                  {isArchivedView ? (
                    <Button label="Restore" variant="secondary" fullWidth={false} loading={restoringId === item.id} onPress={() => handleRestore(item)} />
                  ) : (
                    <StatusPill label={item.status[0].toUpperCase() + item.status.slice(1)} tone={STATUS_TONE[item.status] ?? 'info'} />
                  )}
                </View>
                <View className="mt-3">
                  <View className="mb-1 flex-row items-center justify-between">
                    <AppText variant="caption" numeric>
                      {item.capacity > 0 ? `${item.studentsCount}/${item.capacity} students` : `${item.studentsCount} students`}
                    </AppText>
                  </View>
                  {item.capacity > 0 ? <ProgressBar percent={percent} /> : null}
                </View>
              </Card>
            );
          }}
        />
      )}

      <Fab accessibilityLabel="New batch" onPress={() => router.push('/(admin)/batches/new' as never)} />
    </View>
  );
}
