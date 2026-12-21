import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminAnnouncementList } from '@/lib/data/adapters';
import {
  createAdminAnnouncement,
  deleteAdminAnnouncement,
  fetchAdminAnnouncements,
  updateAdminAnnouncement,
  type CreateAdminAnnouncementPayload,
  type UpdateAdminAnnouncementPayload,
} from '@/lib/data/admin';
import type { AdminAnnouncementCreateResult, AdminAnnouncementList } from '@/types/lms';

export const adminAnnouncementQueryKeys = {
  list: ['admin', 'announcements', 'list'] as const,
};

/** `GET /admin/announcements` — flat, unpaginated (capped at 100 server-side). */
export function useAdminAnnouncementsQuery() {
  return useQuery<AdminAnnouncementList, NormalizedApiError>({
    queryKey: adminAnnouncementQueryKeys.list,
    queryFn: async () => mapAdminAnnouncementList((await fetchAdminAnnouncements()).data),
  });
}

/** `POST /admin/announcements`. */
export function useCreateAdminAnnouncementMutation() {
  const queryClient = useQueryClient();
  return useMutation<AdminAnnouncementCreateResult, NormalizedApiError, CreateAdminAnnouncementPayload>({
    mutationFn: async (payload) => (await createAdminAnnouncement(payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminAnnouncementQueryKeys.list });
    },
  });
}

/** `PATCH /admin/announcements/{announcement}`. */
export function useUpdateAdminAnnouncementMutation(announcementId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, NormalizedApiError, UpdateAdminAnnouncementPayload>({
    mutationFn: async (payload) => (await updateAdminAnnouncement(announcementId, payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminAnnouncementQueryKeys.list });
    },
  });
}

/** `DELETE /admin/announcements/{announcement}` — a real, hard delete; no in-use guard exists (unlike Categories/Courses/Batches), so the UI must confirm before calling this rather than expecting a 409. */
export function useDeleteAdminAnnouncementMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, string>({
    mutationFn: async (announcementId) => deleteAdminAnnouncement(announcementId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminAnnouncementQueryKeys.list });
    },
  });
}
