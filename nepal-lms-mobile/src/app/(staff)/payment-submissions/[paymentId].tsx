import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, ScrollView, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE } from '@/components/payments/payment-card';
import { useNotifyStaffPaymentMutation, useStaffPaymentProofMutation, useStaffPaymentSubmissionQuery } from '@/hooks/use-staff-payments';
import { resolveAssetUrl } from '@/lib/api/assets';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { formatDate, formatNpr } from '@/lib/data/format';

/**
 * Payment submission detail — `GET /staff/payment-submissions/{payment}`
 * (`Staff\PaymentSubmissionController::show()`). Read-only plus "view
 * proof" and "resend notification" — approve/reject belongs to Accounting
 * (`payments.review`, a different portal/permission), explicitly out of
 * scope here per the backend's own permission split.
 */
export default function StaffPaymentSubmissionDetailScreen() {
  const router = useRouter();
  const { paymentId } = useLocalSearchParams<{ paymentId: string }>();
  const payment = useStaffPaymentSubmissionQuery(paymentId);
  const proof = useStaffPaymentProofMutation();
  const notify = useNotifyStaffPaymentMutation(paymentId as string);

  async function handleViewProof() {
    try {
      const destination = await proof.mutateAsync(paymentId as string);
      // Signed proof URLs come back relative to the API — must run through
      // `resolveAssetUrl()` before opening on a native app (no "current
      // origin" the way a browser has); this project has a documented
      // history of exactly this bug when that step is skipped.
      const url = resolveAssetUrl(destination.url);
      if (!url) throw new Error('No proof link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      showToast((error as NormalizedApiError).message ?? 'Unable to open the proof right now.', 'danger');
    }
  }

  async function handleNotify() {
    try {
      await notify.mutateAsync(undefined);
      showToast('Notification recorded.', 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  if (!paymentId) return null;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Payment submission" onBack={() => router.back()} />

      {payment.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={120} radius={22} />
          <SkeletonBlock width="100%" height={160} radius={16} />
        </View>
      ) : payment.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {payment.error.message}
          </AppText>
          <Button label="Try again" onPress={() => payment.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <Card variant="hero">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-3">
                <AppText variant="heading-sm" numberOfLines={1}>
                  {payment.data.studentName ?? 'Student'}
                </AppText>
                <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                  {[payment.data.courseTitle, payment.data.batchTitle].filter(Boolean).join(' • ')}
                </AppText>
              </View>
              <StatusPill label={PAYMENT_STATUS_LABEL[payment.data.status]} tone={PAYMENT_STATUS_TONE[payment.data.status]} />
            </View>
            <AppText variant="display" numeric className="mt-4">
              {formatNpr(payment.data.submittedAmountNpr)}
            </AppText>
            {payment.data.expectedAmountNpr !== payment.data.submittedAmountNpr ? (
              <AppText variant="caption" className="mt-1 text-text-secondary">
                Expected {formatNpr(payment.data.expectedAmountNpr)}
              </AppText>
            ) : null}
            {payment.data.riskLabel !== 'Normal' ? (
              <AppText variant="caption" className="mt-2 text-warning-700 dark:text-warning-500">
                Flagged: {payment.data.riskLabel}
              </AppText>
            ) : null}
          </Card>

          <InsetGroup>
            <ListRow title="Payment method" trailing={<AppText variant="body">{payment.data.paymentMethod}</AppText>} />
            <ListRow title="Reference" trailing={<AppText variant="body">{payment.data.transactionReference ?? '—'}</AppText>} />
            <ListRow title="Submitted" trailing={<AppText variant="body">{formatDate(payment.data.submittedAt)}</AppText>} />
          </InsetGroup>

          {payment.data.rejectionReason ? (
            <Card variant="standard">
              <AppText variant="label" className="text-danger-700 dark:text-danger-500">
                Rejection reason
              </AppText>
              <AppText variant="body" className="mt-1">
                {payment.data.rejectionReason}
              </AppText>
            </Card>
          ) : null}

          {payment.data.proofPreviewAvailable ? (
            <Button label="View proof" variant="secondary" onPress={handleViewProof} loading={proof.isPending} />
          ) : (
            <AppText variant="caption" className="text-text-muted">
              No proof was captured for this payment.
            </AppText>
          )}

          {payment.data.status === 'submitted' || payment.data.status === 'under_review' || payment.data.status === 'rejected' ? (
            <Button label="Resend notification" variant="secondary" onPress={handleNotify} loading={notify.isPending} />
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}
