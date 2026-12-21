import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip, StatusPill, type StatusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChipTabs } from '@/components/ui/segmented-control';
import { CourseThumbnail } from '@/components/courses/course-thumbnail';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useAdminCategoriesQuery } from '@/hooks/use-admin-categories';
import { useAdminCoursesQuery, useRestoreAdminCourseMutation } from '@/hooks/use-admin-courses';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { formatNpr } from '@/lib/data/format';
import type { AdminCourse } from '@/types/lms';

const STATUS_OPTIONS = ['All', 'Published', 'Draft', 'Archived'] as const;
type StatusOption = (typeof STATUS_OPTIONS)[number];

const STATUS_TO_QUERY: Record<StatusOption, string> = {
  All: '',
  Published: 'published',
  Draft: 'draft',
  Archived: 'archived',
};

/** Debounces the raw text input so a keystroke doesn't fire a new `GET /admin/courses?q=` request on every character. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * Courses list — `GET /admin/courses` (`Admin\CourseController::index()`),
 * searchable (`?q=`), status- and category-filterable, paginated via
 * `FlashList` + `useInfiniteQuery`. Mirrors the Users list's structure
 * (`(admin)/users/index.tsx`) with a category chip row swapped in for the
 * role row.
 *
 * "Archived" here is `?status=archived`, which the backend treats as a
 * different concept from the `published`/`draft` `CourseStatus` values it
 * also accepts under the same param — a soft-deleted course, not a
 * `CourseStatus::Archived` value (that enum case is unused). See
 * `CourseController::index()`'s own comment on this. Selecting it changes
 * what a row's status pill means (every row IS archived, so the pill just
 * reads "Archived" rather than reflecting `published`).
 *
 * `show()`/`update()`/`destroy()` all resolve a course against the
 * non-trashed scope — an archived course's own detail screen would 404
 * before a "Restore" button placed there could ever be reached. So an
 * archived row doesn't navigate to the detail screen at all; it shows an
 * inline "Restore" action right here instead.
 */
export default function AdminCoursesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusOption, setStatusOption] = useState<StatusOption>('All');
  const [categoryId, setCategoryId] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const categories = useAdminCategoriesQuery();
  const courses = useAdminCoursesQuery(debouncedSearch, STATUS_TO_QUERY[statusOption], categoryId);
  const restoreCourse = useRestoreAdminCourseMutation();
  const [restoringId, setRestoringId] = useState<string | null>(null);

  async function handleRestore(course: AdminCourse) {
    setRestoringId(course.id);
    try {
      const result = await restoreCourse.mutateAsync(course.id);
      showToast(result.message, 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    } finally {
      setRestoringId(null);
    }
  }

  const rows = useMemo(() => courses.data?.pages.flatMap((page) => page.items) ?? [], [courses.data]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Courses" onBack={() => router.back()} />

      <View className="px-5 pb-3 pt-4">
        <InputField placeholder="Search by title or code" value={search} onChangeText={setSearch} returnKeyType="search" autoCorrect={false} />
      </View>
      <ChipTabs options={[...STATUS_OPTIONS]} value={statusOption} onChange={(value) => setStatusOption(value as StatusOption)} className="mb-2" />

      {categories.data && categories.data.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }} className="mb-3">
          <SelectableChip label="All categories" selected={categoryId === ''} onPress={() => setCategoryId('')} />
          {categories.data.map((category) => (
            <SelectableChip key={category.id} label={category.name} selected={categoryId === category.id} onPress={() => setCategoryId(category.id)} />
          ))}
        </ScrollView>
      ) : null}

      {courses.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : courses.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {courses.error.message}
          </AppText>
          <Button label="Try again" onPress={() => courses.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="book-open"
          title="No courses found"
          description={debouncedSearch || statusOption !== 'All' || categoryId ? 'Try a different search or filter.' : 'Courses you create will show up here.'}
          action={debouncedSearch ? { label: 'Clear search', onPress: () => setSearch('') } : undefined}
        />
      ) : (
        <FlashList<AdminCourse>
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 96 }}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (courses.hasNextPage && !courses.isFetchingNextPage) void courses.fetchNextPage();
          }}
          ListFooterComponent={courses.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null}
          renderItem={({ item }) => {
            const isArchivedView = statusOption === 'Archived';
            const statusLabel = isArchivedView ? 'Archived' : item.published ? 'Published' : 'Draft';
            const statusTone: StatusTone = isArchivedView ? 'info' : item.published ? 'success' : 'warning';
            const priceLabel = item.accessType === 'free' ? 'Free' : formatNpr(item.startingPriceNpr);
            return (
              <ListRow
                leading={<CourseThumbnail uri={item.thumbnailUrl} width={40} radius={8} />}
                title={item.title}
                subtitle={item.category?.name ?? 'Uncategorized'}
                trailing={
                  isArchivedView ? (
                    <Button label="Restore" variant="secondary" fullWidth={false} loading={restoringId === item.id} onPress={() => handleRestore(item)} />
                  ) : (
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <StatusPill label={statusLabel} tone={statusTone} />
                      <AppText variant="caption" numeric>
                        {priceLabel}
                      </AppText>
                    </View>
                  )
                }
                onPress={isArchivedView ? undefined : () => router.push(`/(admin)/courses/${item.id}` as never)}
              />
            );
          }}
        />
      )}

      <Fab accessibilityLabel="New course" onPress={() => router.push('/(admin)/courses/new' as never)} />
    </View>
  );
}
