import { FlashList } from '@shopify/flash-list';
import type { Href } from 'expo-router';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { useMarkAllNotificationsReadMutation, useMarkNotificationReadMutation, useNotificationsQuery } from '@/hooks/use-notifications';
import { formatDate } from '@/lib/data/format';
import type { Announcement } from '@/types/lms';

type Row = { type: 'header'; key: string; label: string } | { type: 'item'; key: string; item: Announcement };

/**
 * Notifications — DESIGN-SYSTEM.md §8.6. Reached from the dashboard bell
 * (kept off the tab bar). Flat rows grouped New/Earlier by read state,
 * unread dot + emphasis weight doubling as the two required signals,
 * tap-to-mark-read, "Mark all read" header link only when something's
 * unread, bell-off empty state with no CTA.
 */
export default function NotificationsScreen() {
  const router = useRouter();
  const notifications = useNotificationsQuery();
  const markRead = useMarkNotificationReadMutation();
  const markAllRead = useMarkAllNotificationsReadMutation();

  const unreadIds = useMemo(() => (notifications.data ?? []).filter((item) => !item.read).map((item) => item.id), [notifications.data]);

  const rows = useMemo<Row[]>(() => {
    if (!notifications.data) return [];
    const unread = notifications.data.filter((item) => !item.read);
    const read = notifications.data.filter((item) => item.read);
    return [
      ...(unread.length ? [{ type: 'header' as const, key: 'header-new', label: 'New' }, ...unread.map((item) => ({ type: 'item' as const, key: item.id, item }))] : []),
      ...(read.length ? [{ type: 'header' as const, key: 'header-earlier', label: 'Earlier' }, ...read.map((item) => ({ type: 'item' as const, key: item.id, item }))] : []),
    ];
  }, [notifications.data]);

  function handlePress(item: Announcement) {
    if (!item.read) markRead.mutate(item.id);
    if (item.href) router.push(item.href as Href);
  }

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar
        title="Notifications"
        onBack={() => router.back()}
        trailingElement={
          unreadIds.length > 0 ? (
            <Pressable onPress={() => markAllRead.mutate(unreadIds)} disabled={markAllRead.isPending} accessibilityRole="button">
              <AppText variant="label" className="text-accent-600">
                Mark all read
              </AppText>
            </Pressable>
          ) : undefined
        }
      />

      {notifications.isPending ? (
        <View style={{ gap: 8 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : notifications.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700">
            {notifications.error.message}
          </AppText>
          <Button label="Try again" onPress={() => notifications.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState icon="bell-off" title="You're all caught up" />
      ) : (
        <FlashList<Row>
          data={rows}
          keyExtractor={(row) => row.key}
          getItemType={(row) => row.type}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
          renderItem={({ item: row }) =>
            row.type === 'header' ? (
              <AppText variant="overline" className="pb-2 pt-4">
                {row.label}
              </AppText>
            ) : (
              // Not the shared `ListRow` here: DESIGN-SYSTEM.md §8.6 requires the
              // title's *weight* to flip with read state (body-emphasis unread,
              // body read) on top of the leading dot, and `ListRow` hardcodes
              // `body-emphasis` for every row's title.
              <Pressable
                onPress={() => handlePress(row.item)}
                className="min-h-[56px] flex-row items-center px-4 py-2 active:bg-surface-sunken"
              >
                <View className="mr-3 h-2 w-2 items-center justify-center">
                  {!row.item.read ? <View className="h-2 w-2 rounded-full bg-accent-600" /> : null}
                </View>
                <View className="flex-1">
                  <AppText variant={row.item.read ? 'body' : 'body-emphasis'} numberOfLines={2}>
                    {row.item.title}
                  </AppText>
                  <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                    {row.item.summary ?? formatDate(row.item.publishedAt)}
                  </AppText>
                </View>
              </Pressable>
            )
          }
        />
      )}
    </View>
  );
}
