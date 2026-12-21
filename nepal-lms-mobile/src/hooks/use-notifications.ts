import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAnnouncement } from '@/lib/data/adapters';
import { markAnnouncementRead } from '@/lib/data/course';
import { fetchNotifications } from '@/lib/data/notifications';
import type { Announcement } from '@/types/lms';

/**
 * Query-key ownership for the Notifications screen — see
 * BUILD-LOG-PHASE1.md §4.4. Deliberately separate from
 * `courseQueryKeys.announcements` (per-enrollment) even though both read
 * `ApiAnnouncement` through the same `mapAnnouncement` adapter: this is the
 * cross-course "my notifications" feed, its own cache entry, invalidated
 * on its own.
 */
export const notificationQueryKeys = {
  list: ['notifications', 'list'] as const,
};

export function useNotificationsQuery() {
  return useQuery<Announcement[], NormalizedApiError>({
    queryKey: notificationQueryKeys.list,
    queryFn: async () => (await fetchNotifications()).data.map(mapAnnouncement),
  });
}

/** Marks one notification read. Invalidates only the notifications list — this screen doesn't own the dashboard's preview cache. */
export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ read: boolean }, NormalizedApiError, string>({
    mutationFn: async (announcementId: string) => (await markAnnouncementRead(announcementId)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.list });
    },
  });
}

/**
 * "Mark all read" header action (DESIGN-SYSTEM.md §8.6). There's no bulk
 * endpoint in API-CONTRACT.md, so this fires the same per-item
 * `POST .../read` call for every currently-unread id and invalidates the
 * list once, rather than once per item.
 */
export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();
  return useMutation<void, NormalizedApiError, string[]>({
    mutationFn: async (announcementIds: string[]) => {
      await Promise.all(announcementIds.map((id) => markAnnouncementRead(id)));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.list });
    },
  });
}
