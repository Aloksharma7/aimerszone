/**
 * `/support/*` — the staff support ticket inbox. `Api/V1/Support/TicketController.php`
 * + `routes/api.php`'s `support` prefix group. Distinct from
 * `lib/data/support.ts` (the STUDENT portal's own "my support" screen —
 * contact info, FAQs, and creating/viewing a student's own tickets) despite
 * hitting the same underlying `support_tickets` table; that file is never
 * imported here and this one is never imported there. One function per API
 * area, called only from `src/hooks/use-support-inbox.ts`.
 */
import { apiFetch } from '@/lib/api/client';

import type {
  ApiSupportInboxAssigneesResponse,
  ApiSupportInboxReplyPayload,
  ApiSupportInboxTicketDetailResponse,
  ApiSupportInboxTicketListResponse,
  ApiSupportInboxUpdatePayload,
} from './api-dtos';

export type FetchSupportInboxTicketsParams = {
  search?: string;
  status?: string;
  assignedTo?: string;
};

/**
 * `GET /support/tickets` — `support.view`-gated. `search`/`status`/`assigned_to`
 * filterable. Not paginated (backend caps at `perPage(100)`, no page param),
 * and the backend's own sort order (open→pending→resolved→closed, oldest
 * first within each) is intentional — the caller must not re-sort this.
 */
export function fetchSupportInboxTickets(params: FetchSupportInboxTicketsParams = {}) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.status) query.set('status', params.status);
  if (params.assignedTo) query.set('assigned_to', params.assignedTo);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiSupportInboxTicketListResponse>(`/support/tickets${suffix}`);
}

/** `GET /support/tickets/{ticket}` — full thread. `messages` already excludes internal notes for a non-manager viewer. */
export function fetchSupportInboxTicket(ticketId: string) {
  return apiFetch<ApiSupportInboxTicketDetailResponse>(`/support/tickets/${ticketId}`);
}

/**
 * `POST /support/tickets/{ticket}/messages` — posts a reply (optionally an
 * internal note, meaningful only for a manager). A staff reply auto-advances
 * status to "pending" server-side unless `status` is explicitly passed —
 * that logic lives only on the backend, never duplicated here.
 */
export function replySupportInboxTicket(ticketId: string, payload: ApiSupportInboxReplyPayload) {
  return apiFetch<ApiSupportInboxTicketDetailResponse>(`/support/tickets/${ticketId}/messages`, {
    method: 'POST',
    body: payload,
  });
}

/** `PATCH /support/tickets/{ticket}` — status/priority/assignment/resolution note, without posting a message. `support.manage`-gated. */
export function updateSupportInboxTicket(ticketId: string, payload: ApiSupportInboxUpdatePayload) {
  return apiFetch<ApiSupportInboxTicketDetailResponse>(`/support/tickets/${ticketId}`, {
    method: 'PATCH',
    body: payload,
  });
}

/** `GET /support/assignees` — `support.manage`-gated; staff eligible to be assigned a ticket. */
export function fetchSupportInboxAssignees() {
  return apiFetch<ApiSupportInboxAssigneesResponse>('/support/assignees');
}
