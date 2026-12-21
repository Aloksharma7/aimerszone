import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { AppText } from '@/components/ui/text';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { Payment, PaymentStatus } from '@/types/lms';

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under review',
  approved: 'Approved',
  rejected: 'Rejected',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};

/**
 * Not documented anywhere as a fixed mapping — a judgment call following the
 * task brief's guidance: approved -> success, rejected/cancelled -> danger,
 * submitted/under_review (and pre-submission draft) -> warning since they're
 * all "awaiting outcome," refunded -> info since it's a resolved-but-neutral
 * terminal state, distinct from both a live approval and a failure.
 */
export const PAYMENT_STATUS_TONE: Record<PaymentStatus, StatusTone> = {
  draft: 'warning',
  submitted: 'warning',
  under_review: 'warning',
  approved: 'success',
  rejected: 'danger',
  refunded: 'info',
  cancelled: 'danger',
};

export type PaymentCardProps = {
  payment: Payment;
  onPress: () => void;
  className?: string;
};

/** DESIGN-SYSTEM.md §8.4's payment card: amount (heading-sm, tabular) + status pill top-right, course/batch caption, date bottom-right. */
export function PaymentCard({ payment, onPress, className = '' }: PaymentCardProps) {
  const amount = payment.submittedAmountNpr ?? payment.expectedAmountNpr;
  const subtitle = [payment.courseTitle, payment.batchTitle].filter(Boolean).join(' • ');

  return (
    <Card variant="standard" onPress={onPress} className={className}>
      <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
        <AppText variant="heading-sm" numeric>
          {formatNpr(amount)}
        </AppText>
        <StatusPill label={PAYMENT_STATUS_LABEL[payment.status]} tone={PAYMENT_STATUS_TONE[payment.status]} />
      </View>
      {subtitle ? (
        <AppText variant="caption" numberOfLines={1} className="mt-1">
          {subtitle}
        </AppText>
      ) : null}
      <View className="mt-2 flex-row justify-end">
        <AppText variant="caption" numeric>
          {formatDate(payment.submittedAt)}
        </AppText>
      </View>
    </Card>
  );
}
