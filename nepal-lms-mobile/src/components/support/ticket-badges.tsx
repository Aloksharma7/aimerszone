import type { StatusTone } from '@/components/ui/badge';
import type { SupportInboxTicketPriority, SupportInboxTicketStatus } from '@/types/lms';

export const TICKET_STATUS_LABEL: Record<SupportInboxTicketStatus, string> = {
  open: 'Open',
  pending: 'Pending',
  resolved: 'Resolved',
  closed: 'Closed',
};

/**
 * Not documented anywhere as a fixed mapping — a judgment call mirroring
 * `PAYMENT_STATUS_TONE`'s reasoning: open (nobody has answered yet) reads as
 * the most urgent so it gets warning, pending (waiting on the student, ball
 * is in their court) is a calmer info, resolved is success, closed is a
 * neutral terminal state reusing info rather than adding a fifth tone.
 */
export const TICKET_STATUS_TONE: Record<SupportInboxTicketStatus, StatusTone> = {
  open: 'warning',
  pending: 'info',
  resolved: 'success',
  closed: 'info',
};

export const TICKET_PRIORITY_LABEL: Record<SupportInboxTicketPriority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
};

/** `high` gets the same warning tone as an overdue-refund exception — it's the priority level meant to catch a scanning eye. */
export const TICKET_PRIORITY_TONE: Record<SupportInboxTicketPriority, StatusTone> = {
  low: 'info',
  normal: 'info',
  high: 'warning',
};
