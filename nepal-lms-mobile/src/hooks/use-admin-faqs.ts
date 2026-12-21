import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminFaq } from '@/lib/data/adapters';
import {
  createAdminFaq,
  deleteAdminFaq,
  fetchAdminFaqs,
  updateAdminFaq,
  type UpsertAdminFaqPayload,
} from '@/lib/data/admin';
import type { AdminFaq } from '@/types/lms';

export const adminFaqQueryKeys = {
  list: ['admin', 'faqs', 'list'] as const,
};

/** `GET /admin/faqs` — flat, unpaginated; includes unpublished entries the public support page hides. */
export function useAdminFaqsQuery() {
  return useQuery<AdminFaq[], NormalizedApiError>({
    queryKey: adminFaqQueryKeys.list,
    queryFn: async () => (await fetchAdminFaqs()).data.map(mapAdminFaq),
  });
}

/** `POST /admin/faqs`. */
export function useCreateAdminFaqMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, NormalizedApiError, UpsertAdminFaqPayload>({
    mutationFn: async (payload) => (await createAdminFaq(payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminFaqQueryKeys.list });
    },
  });
}

/** `PATCH /admin/faqs/{faq}`. */
export function useUpdateAdminFaqMutation(faqId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, NormalizedApiError, UpsertAdminFaqPayload>({
    mutationFn: async (payload) => (await updateAdminFaq(faqId, payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminFaqQueryKeys.list });
    },
  });
}

/** `DELETE /admin/faqs/{faq}` — a plain hard delete with no in-use guard at all (unlike Categories' `category_in_use` 409) — the UI must not invent a fake "in use" check before calling this. */
export function useDeleteAdminFaqMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, string>({
    mutationFn: async (faqId) => deleteAdminFaq(faqId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminFaqQueryKeys.list });
    },
  });
}
