import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useTeacherAnnouncementsQuery } from '@/hooks/use-teacher-announcements';
import { formatDate } from '@/lib/data/format';
import type { Announcement } from '@/types/lms';

/**
 * Teacher Announcements (list) — reached from the Dashboard's header bell
 * icon, same convention as the Student portal reaching Notifications off
 * its own header rather than a tab. Real `GET /teacher/announcements`
 * (`Teacher\AnnouncementController::index()`), paginated via FlashList +
 * `useInfiniteQuery`, same shape as the Student Receipts/Payments screens.
 *
 * `AnnouncementResource` (shared by the student notifications feed and this
 * endpoint) carries `course_title` but no `batch_id`/`batch_title` field —
 * a teacher's announcement is always addressed to one specific batch
 * (`store()` requires `batch_id`), but the read shape doesn't expose which
 * one beyond the course it belongs to. Rows show course + pinned-state +
 * date; a batch name isn't available to show without a backend change.
 */
export default function TeacherAnnouncementsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const announcements = useTeacherAnnouncementsQuery();

  const items = announcements.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Announcements" onBack={() => router.back()} />

      {announcements.isPending ? (
        <View style={{ gap: 8 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : announcements.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700">
            {announcements.error.message}
          </AppText>
          <Button label="Try again" onPress={() => announcements.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="volume-2"
          title="No announcements yet"
          description="Announcements you publish to your batches will show up here."
        />
      ) : (
        <FlashList<Announcement>
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
          renderItem={({ item }) => (
            <ListRow
              title={item.title}
              titleNumberOfLines={2}
              subtitle={[item.courseTitle, formatDate(item.publishedAt)].filter(Boolean).join(' • ')}
              trailing={item.pinned ? <StatusPill label="Pinned" tone="info" /> : undefined}
            />
          )}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (announcements.hasNextPage && !announcements.isFetchingNextPage) void announcements.fetchNextPage();
          }}
          ListFooterComponent={
            announcements.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null
          }
        />
      )}

      <View style={{ paddingBottom: Math.max(insets.bottom, 16) }} className="border-t border-border bg-surface px-5 pt-4">
        <Button label="New announcement" leadingIcon="edit-3" onPress={() => router.push('/(teacher)/announcements/new')} />
      </View>
    </View>
  );
}
