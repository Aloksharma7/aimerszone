import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { AppText } from '@/components/ui/text';
import { CourseCard } from '@/components/courses/course-card';
import { useEnrollmentsQuery } from '@/hooks/use-courses';
import type { EnrollmentSummary } from '@/types/lms';

const ACTIVE_STATUSES = new Set(['active', 'pending']);

/** My Courses (Courses tab) — DESIGN-SYSTEM.md §8.2. Real `GET /student/courses` list via a FlashList. */
export default function CoursesScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<'Active' | 'Completed'>('Active');
  const enrollments = useEnrollmentsQuery();

  const filtered = useMemo(() => {
    if (!enrollments.data) return [];
    return enrollments.data.filter((enrollment) =>
      filter === 'Active' ? ACTIVE_STATUSES.has(enrollment.status) : !ACTIVE_STATUSES.has(enrollment.status),
    );
  }, [enrollments.data, filter]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="My Courses" />
      <View className="px-5 pb-4 pt-4">
        <SegmentedControl options={['Active', 'Completed']} value={filter} onChange={(value) => setFilter(value as 'Active' | 'Completed')} />
      </View>

      {enrollments.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : enrollments.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700">
            {enrollments.error.message}
          </AppText>
          <Button label="Try again" onPress={() => enrollments.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="book-open"
          title={filter === 'Active' ? 'Explore courses' : 'No completed courses yet'}
          description={
            filter === 'Active'
              ? 'Your enrolled courses will appear here once you enroll in a batch.'
              : 'Courses you finish or whose access has ended will show up here.'
          }
          action={filter === 'Active' ? { label: 'Browse catalogue', onPress: () => router.push('/(student)/catalogue') } : undefined}
        />
      ) : (
        <FlashList<EnrollmentSummary>
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 96 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => <CourseCard enrollment={item} onPress={() => router.push(`/(student)/course/${item.id}`)} />}
        />
      )}

      <Fab onPress={() => router.push('/(student)/catalogue')} />
    </View>
  );
}
