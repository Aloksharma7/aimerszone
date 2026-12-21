import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { ChipTabs } from '@/components/ui/segmented-control';
import { COLORS } from '@/constants/theme';
import { useStaffStudentsQuery } from '@/hooks/use-staff-students';
import type { StaffStudent, StaffStudentStatus } from '@/types/lms';

const STATUS_OPTIONS = ['All', 'Active', 'Pending', 'Suspended'] as const;
type StatusOption = (typeof STATUS_OPTIONS)[number];

const STATUS_TO_QUERY: Record<StatusOption, string> = {
  All: '',
  Active: 'active',
  Pending: 'pending',
  Suspended: 'suspended',
};

const STATUS_TONE: Record<StaffStudentStatus, StatusTone> = {
  active: 'success',
  pending: 'warning',
  suspended: 'danger',
};

const STATUS_LABEL: Record<StaffStudentStatus, string> = {
  active: 'Active',
  pending: 'Pending',
  suspended: 'Suspended',
};

/** Debounces the raw text input so a keystroke doesn't fire a new `GET /staff/students?q=` request on every character. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * Students list — `GET /staff/students` (`Staff\StudentController::index()`),
 * searchable (`?q=`), status-filterable, paginated via `FlashList` +
 * `useInfiniteQuery`. Mirrors the Batches list's structure
 * (`(teacher)/batches/index.tsx`) with the Catalogue screen's search input
 * (`(student)/catalogue/index.tsx`) layered on top.
 */
export default function StaffStudentsScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusOption, setStatusOption] = useState<StatusOption>('All');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const students = useStaffStudentsQuery(debouncedSearch, STATUS_TO_QUERY[statusOption]);

  const rows = useMemo(() => students.data?.pages.flatMap((page) => page.items) ?? [], [students.data]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Students" onBack={() => router.back()} />

      <View className="px-5 pb-3 pt-4">
        <InputField placeholder="Search by name or mobile" value={search} onChangeText={setSearch} returnKeyType="search" autoCorrect={false} />
      </View>
      <ChipTabs options={[...STATUS_OPTIONS]} value={statusOption} onChange={(value) => setStatusOption(value as StatusOption)} className="mb-3" />

      {students.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : students.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {students.error.message}
          </AppText>
          <Button label="Try again" onPress={() => students.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="users"
          title="No students found"
          description={debouncedSearch ? 'Try a different search term.' : 'Students you onboard will show up here.'}
          action={debouncedSearch ? { label: 'Clear search', onPress: () => setSearch('') } : undefined}
        />
      ) : (
        <FlashList<StaffStudent>
          data={rows}
          keyExtractor={(student) => student.id}
          contentContainerStyle={{ paddingBottom: 96 }}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (students.hasNextPage && !students.isFetchingNextPage) void students.fetchNextPage();
          }}
          ListFooterComponent={
            students.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null
          }
          renderItem={({ item }) => (
            <ListRow
              title={item.name}
              subtitle={item.currentCourseTitle ?? item.mobile}
              trailing={<StatusPill label={STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />}
              onPress={() => router.push(`/(staff)/students/${item.id}` as never)}
            />
          )}
        />
      )}

      <Fab accessibilityLabel="New student" onPress={() => router.push('/(staff)/students/new' as never)} />
    </View>
  );
}
