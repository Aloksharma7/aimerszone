import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapSupportOverview } from '@/lib/data/adapters';
import { createSupportTicket, fetchSupportOverview, type CreateSupportTicketPayload } from '@/lib/data/support';
import type { SupportOverview } from '@/types/lms';

/** BUILD-LOG-PHASE1.md §4.4 pattern — one combined overview query, invalidated after a successful new-ticket submission so the list picks up the just-created ticket. */
export const supportQueryKeys = {
  overview: ['support', 'overview'] as const,
};

export function useSupportOverviewQuery() {
  return useQuery<SupportOverview, NormalizedApiError>({
    queryKey: supportQueryKeys.overview,
    queryFn: async () => mapSupportOverview((await fetchSupportOverview()).data),
  });
}

export type CreateSupportTicketResult = {
  id: string;
  reference: string;
  status: string;
};

/** `POST /student/support-tickets` — a `409 support_tickets_disabled` error surfaces through `NormalizedApiError.code`; the screen shows its `message` verbatim rather than a generic one. */
export function useCreateSupportTicketMutation() {
  const queryClient = useQueryClient();
  return useMutation<CreateSupportTicketResult, NormalizedApiError, CreateSupportTicketPayload>({
    mutationFn: async (payload) => {
      const response = await createSupportTicket(payload);
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supportQueryKeys.overview });
    },
  });
}
