import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import {
  fetchSupportInboxAssignees,
  fetchSupportInboxTicket,
  fetchSupportInboxTickets,
  replySupportInboxTicket,
  updateSupportInboxTicket,
} from '@/lib/data/support-inbox';
import {
  mapSupportInboxAssignee,
  mapSupportInboxTicketDetail,
  mapSupportInboxTicketList,
} from '@/lib/data/adapters';
import type {
  SupportInboxAssignee,
  SupportInboxTicketDetail,
  SupportInboxTicketList,
  SupportInboxTicketPriority,
  SupportInboxTicketStatus,
} from '@/types/lms';

export const supportInboxQueryKeys = {
  list: (search: string, status: string, assignedTo: string) => ['support-inbox', 'tickets', 'list', search, status, assignedTo] as const,
  detail: (ticketId: string) => ['support-inbox', 'tickets', 'detail', ticketId] as const,
  assignees: () => ['support-inbox', 'assignees'] as const,
};

export type UseSupportInboxTicketsParams = {
  search?: string;
  status?: string;
  assignedTo?: string;
};

/**
 * `GET /support/tickets` — `support.view`-gated, non-paginated (backend caps
 * at `perPage(100)`, no page param), same single-shot `{ items, metrics }`
 * shape as the Accounting adjustments/refunds/receipts lists, so this is a
 * plain `useQuery` rather than `useInfiniteQuery`. `search`/`status`/
 * `assignedTo` are part of the query key so a new filter starts its own
 * fresh fetch instead of reusing a stale cached result.
 */
export function useSupportInboxTicketsQuery(params: UseSupportInboxTicketsParams = {}) {
  const search = params.search ?? '';
  const status = params.status ?? '';
  const assignedTo = params.assignedTo ?? '';
  return useQuery<SupportInboxTicketList, NormalizedApiError>({
    queryKey: supportInboxQueryKeys.list(search, status, assignedTo),
    queryFn: async () =>
      mapSupportInboxTicketList(
        (
          await fetchSupportInboxTickets({
            search: search || undefined,
            status: status || undefined,
            assignedTo: assignedTo || undefined,
          })
        ).data,
      ),
  });
}

/** `GET /support/tickets/{ticket}` — full thread, refetched (not read out of the list cache) since the list row doesn't carry `messages`/`canManage`/contact fields. */
export function useSupportInboxTicketQuery(ticketId: string | undefined) {
  return useQuery<SupportInboxTicketDetail, NormalizedApiError>({
    queryKey: supportInboxQueryKeys.detail(ticketId ?? ''),
    queryFn: async () => mapSupportInboxTicketDetail((await fetchSupportInboxTicket(ticketId as string)).data),
    enabled: Boolean(ticketId),
  });
}

export type ReplySupportInboxTicketInput = {
  body: string;
  isInternal?: boolean;
  status?: SupportInboxTicketStatus;
};

/**
 * `POST /support/tickets/{ticket}/messages` — posts a reply (or an internal
 * note). Never forces a `status` unless the caller explicitly picked one;
 * the backend's own auto-advance-to-"pending" rule for a plain staff reply
 * is not duplicated here. Invalidates this ticket's detail (the reply and
 * any server-driven status change both land there) and the ticket list
 * (status/updatedAt/messageCount can change).
 */
export function useReplySupportInboxTicketMutation(ticketId: string) {
  const queryClient = useQueryClient();
  return useMutation<SupportInboxTicketDetail, NormalizedApiError, ReplySupportInboxTicketInput>({
    mutationFn: async (input) =>
      mapSupportInboxTicketDetail(
        (
          await replySupportInboxTicket(ticketId, {
            body: input.body,
            is_internal: input.isInternal,
            status: input.status,
          })
        ).data,
      ),
    onSuccess: (detail) => {
      queryClient.setQueryData(supportInboxQueryKeys.detail(ticketId), detail);
      void queryClient.invalidateQueries({ queryKey: ['support-inbox', 'tickets', 'list'] });
    },
  });
}

export type UpdateSupportInboxTicketInput = {
  status?: SupportInboxTicketStatus;
  priority?: SupportInboxTicketPriority;
  assignedTo?: string | null;
  resolutionNote?: string | null;
};

/** `PATCH /support/tickets/{ticket}` — status/priority/assignment/resolution note, `support.manage`-gated, separate from posting a message. */
export function useUpdateSupportInboxTicketMutation(ticketId: string) {
  const queryClient = useQueryClient();
  return useMutation<SupportInboxTicketDetail, NormalizedApiError, UpdateSupportInboxTicketInput>({
    mutationFn: async (input) =>
      mapSupportInboxTicketDetail(
        (
          await updateSupportInboxTicket(ticketId, {
            status: input.status,
            priority: input.priority,
            assigned_to: input.assignedTo,
            resolution_note: input.resolutionNote,
          })
        ).data,
      ),
    onSuccess: (detail) => {
      queryClient.setQueryData(supportInboxQueryKeys.detail(ticketId), detail);
      void queryClient.invalidateQueries({ queryKey: ['support-inbox', 'tickets', 'list'] });
    },
  });
}

/** `GET /support/assignees` — `support.manage`-gated; only fetch this when the viewer can actually manage the ticket (`enabled` at the call site). */
export function useSupportInboxAssigneesQuery(enabled: boolean) {
  return useQuery<SupportInboxAssignee[], NormalizedApiError>({
    queryKey: supportInboxQueryKeys.assignees(),
    queryFn: async () => (await fetchSupportInboxAssignees()).data.map(mapSupportInboxAssignee),
    enabled,
  });
}
