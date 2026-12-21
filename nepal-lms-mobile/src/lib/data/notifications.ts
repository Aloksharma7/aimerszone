/**
 * `GET /student/notifications` — the "Notifications" API area
 * (API-CONTRACT.md). Same underlying feed and `ApiAnnouncement` shape as
 * the per-course announcements endpoint in `./course.ts` — capped at 50
 * server-side, newest/pinned first, no pagination. Marking one read reuses
 * `markAnnouncementRead` from `./course.ts` since it's the exact same
 * `POST /student/announcements/{announcement}/read` endpoint, just
 * triggered from a different screen.
 */
import { apiFetch } from '@/lib/api/client';

import type { ApiAnnouncementListResponse } from './api-dtos';

export function fetchNotifications() {
  return apiFetch<ApiAnnouncementListResponse>('/student/notifications');
}
