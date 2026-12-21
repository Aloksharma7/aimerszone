/**
 * `/student/support` — API-CONTRACT.md's "Support" section. One combined
 * `GET` for the whole screen (contact info, FAQs, the student's own
 * enrollments for the new-ticket course picker, and their existing
 * tickets), plus the `POST` that creates a new ticket. There is
 * deliberately no ticket-detail fetch here — see API-CONTRACT.md's
 * "Confirmed backend limitation" note: the only detail endpoint requires
 * `support.view`, which real students don't have.
 */
import { apiFetch } from '@/lib/api/client';

import type { ApiSupportOverviewResponse, ApiSupportTicketCreateResponse } from './api-dtos';

export function fetchSupportOverview() {
  return apiFetch<ApiSupportOverviewResponse>('/student/support');
}

export type CreateSupportTicketPayload = {
  subject: string;
  message: string;
  category?: string;
  enrollmentId: string | null;
};

export function createSupportTicket(payload: CreateSupportTicketPayload) {
  return apiFetch<ApiSupportTicketCreateResponse>('/student/support-tickets', {
    method: 'POST',
    body: {
      subject: payload.subject,
      message: payload.message,
      category: payload.category || undefined,
      enrollment_id: payload.enrollmentId,
    },
  });
}
