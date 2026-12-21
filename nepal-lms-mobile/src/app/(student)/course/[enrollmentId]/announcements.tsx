import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { useCourseAnnouncementsQuery, useMarkAnnouncementReadMutation } from '@/hooks/use-courses';
import { formatDate } from '@/lib/data/format';
import type { Announcement } from '@/types/lms';

/** Announcements — DESIGN-SYSTEM.md §8.3.7. Same flat-list-with-unread-dot pattern as the Dashboard's announcement section, full list instead of a 3-item preview. */
export default function CourseAnnouncementsScreen() {
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const announcements = useCourseAnnouncementsQuery(enrollmentId);
  const markRead = useMarkAnnouncementReadMutation(enrollmentId);

  if (announcements.isPending) {
    return (
      <View style={{ gap: 8 }} className="px-5 pt-4">
        <ListRowSkeleton />
        <ListRowSkeleton />
        <ListRowSkeleton />
      </View>
    );
  }

  if (announcements.isError) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <AppText variant="body" className="text-center text-danger-700">
          {announcements.error.message}
        </AppText>
        <Button label="Try again" onPress={() => announcements.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
      </View>
    );
  }

  if (announcements.data.length === 0) {
    return <EmptyState icon="volume-2" title="No announcements yet" description="Updates from your teacher for this course will appear here." />;
  }

  return (
    <FlashList<Announcement>
      data={announcements.data}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
      ItemSeparatorComponent={() => <View className="h-px bg-border" />}
      renderItem={({ item }) => (
        <ListRow
          title={item.title}
          titleNumberOfLines={2}
          subtitle={item.summary ?? formatDate(item.publishedAt)}
          leading={!item.read ? <View className="h-2 w-2 rounded-full bg-accent-600" /> : undefined}
          onPress={!item.read ? () => markRead.mutate(item.id) : undefined}
        />
      )}
    />
  );
}
