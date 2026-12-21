import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { Banner, showToast } from '@/components/ui/toast';
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE } from '@/components/payments/payment-card';
import {
  useAccountingPaymentDecisionMutation,
  useAccountingPaymentProofMutation,
  useAccountingPaymentQuery,
} from '@/hooks/use-accounting-payments';
import { resolveAssetUrl } from '@/lib/api/assets';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { AccountingPaymentDecisionResult } from '@/types/lms';

// Statuses the backend still considers reviewable (`Payment::isReviewable()`)
// — everything else (approved/rejected/refunded/cancelled/draft) has already
// left the queue, so the decision actions are hidden rather than left to
// fail with a 409 on tap.
const REVIEWABLE_STATUSES = new Set(['submitted', 'under_review']);

const reasonSchema = z.object({
  // Mirrors the backend's own `min:5|max:500` validation on `decide()`'s
  // `reason` field so the form fails the same way the API would, before a
  // round trip.
  reason: z.string().trim().min(5, 'At least 5 characters').max(500, 'Keep this under 500 characters'),
});
type ReasonFormValues = z.infer<typeof reasonSchema>;

/**
 * Accounting payment decision screen — `GET /accounting/payments/{payment}`
 * (`Accounting\PaymentController::show()`). Everything the accountant needs
 * to decide, plus the three real decision actions this queue exists for:
 * Approve (wordless native confirm — the amounts/proof are already on
 * screen, nothing more to say), Reject and Flag (each requires a reason,
 * matching the required-reason pattern in `(admin)/users/[userId].tsx`'s
 * action sheets). The backend's own `message` from `decide()` is shown
 * verbatim on success, never re-derived here.
 */
export default function AccountingPaymentDetailScreen() {
  const router = useRouter();
  const { paymentId } = useLocalSearchParams<{ paymentId: string }>();
  const payment = useAccountingPaymentQuery(paymentId);
  const proof = useAccountingPaymentProofMutation();
  const decision = useAccountingPaymentDecisionMutation(paymentId as string);
  const [sheet, setSheet] = useState<'reject' | 'flag' | null>(null);

  function handleDecided(result: AccountingPaymentDecisionResult) {
    showToast(result.message, 'success');
    router.back();
  }

  async function handleViewProof() {
    try {
      const destination = await proof.mutateAsync(paymentId as string);
      // Signed proof URLs come back relative to the API — must run through
      // `resolveAssetUrl()` before opening on a native app, a documented
      // bug in this project when that step is skipped.
      const url = resolveAssetUrl(destination.url);
      if (!url) throw new Error('No proof link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      showToast((error as NormalizedApiError).message ?? 'Unable to open the proof right now.', 'danger');
    }
  }

  function handleApprove() {
    // Wordless by design — every fact needed to decide is already on
    // screen; a confirm dialog here is a safety catch against a mistap,
    // not a place for more copy.
    Alert.alert('Approve this payment?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: async () => {
          try {
            const result = await decision.mutateAsync({ decision: 'approve' });
            handleDecided(result);
          } catch (error) {
            showToast((error as NormalizedApiError).message, 'danger');
          }
        },
      },
    ]);
  }

  if (!paymentId) return null;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Payment review" onBack={() => router.back()} />

      {payment.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={120} radius={22} />
          <SkeletonBlock width="100%" height={200} radius={16} />
        </View>
      ) : payment.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {payment.error.message}
          </AppText>
          <Button label="Try again" onPress={() => payment.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 32 }}>
            <Card variant="hero">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <AppText variant="heading-sm" numberOfLines={1}>
                    {payment.data.student.name}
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
            </Card>

            {payment.data.duplicateCheck.state !== 'clear' ? (
              <Banner
                tone={payment.data.duplicateCheck.state === 'duplicate' ? 'danger' : 'warning'}
                message={payment.data.duplicateCheck.message}
              />
            ) : null}

            <InsetGroup>
              <ListRow title="Student code" trailing={<AppText variant="body">{payment.data.student.studentCode ?? '—'}</AppText>} />
              <ListRow title="Mobile" trailing={<AppText variant="body">{payment.data.student.mobile ?? '—'}</AppText>} />
              <ListRow title="Existing enrollment" trailing={<AppText variant="body">{payment.data.existingEnrollmentLabel}</AppText>} />
            </InsetGroup>

            <InsetGroup>
              <ListRow title="Payment method" trailing={<AppText variant="body">{payment.data.paymentMethod}</AppText>} />
              <ListRow title="Reference" trailing={<AppText variant="body">{payment.data.transactionReference ?? '—'}</AppText>} />
              <ListRow title="Paid" trailing={<AppText variant="body">{payment.data.paidAt ? formatDate(payment.data.paidAt) : '—'}</AppText>} />
              <ListRow title="Submitted" trailing={<AppText variant="body">{formatDate(payment.data.submittedAt)}</AppText>} />
              <ListRow title="Submitted by" trailing={<AppText variant="body">{payment.data.submittedByName ?? '—'}</AppText>} />
            </InsetGroup>

            {payment.data.proof.available ? (
              <Button
                label={`View proof${payment.data.proof.sizeLabel ? ` (${payment.data.proof.sizeLabel})` : ''}`}
                variant="secondary"
                onPress={handleViewProof}
                loading={proof.isPending}
              />
            ) : (
              <AppText variant="caption" className="text-text-muted">
                No proof was captured for this payment.
              </AppText>
            )}

            {REVIEWABLE_STATUSES.has(payment.data.status) ? (
              <View style={{ gap: 12 }} className="mt-2">
                <Button label="Approve" onPress={handleApprove} loading={decision.isPending} />
                <Button label="Flag for review" variant="secondary" onPress={() => setSheet('flag')} disabled={decision.isPending} />
                <Button label="Reject" variant="destructive-outline" onPress={() => setSheet('reject')} disabled={decision.isPending} />
              </View>
            ) : null}
          </ScrollView>

          <DecisionReasonSheet
            visible={sheet !== null}
            decision={sheet ?? 'reject'}
            onClose={() => setSheet(null)}
            mutation={decision}
            onDecided={handleDecided}
          />
        </>
      )}
    </View>
  );
}

function DecisionReasonSheet({
  visible,
  decision,
  onClose,
  mutation,
  onDecided,
}: {
  visible: boolean;
  decision: 'reject' | 'flag';
  onClose: () => void;
  mutation: ReturnType<typeof useAccountingPaymentDecisionMutation>;
  onDecided: (result: AccountingPaymentDecisionResult) => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReasonFormValues>({
    resolver: zodResolver(reasonSchema),
    defaultValues: { reason: '' },
  });

  function handleClose() {
    reset({ reason: '' });
    setFormError(null);
    onClose();
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await mutation.mutateAsync({ decision, reason: values.reason.trim() });
      reset({ reason: '' });
      onClose();
      onDecided(result);
    } catch (error) {
      setFormError((error as NormalizedApiError).message);
    }
  });

  return (
    <BottomSheet visible={visible} onClose={handleClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-4">
          {decision === 'reject' ? 'Reject payment' : 'Flag for review'}
        </AppText>
        <Controller
          control={control}
          name="reason"
          render={({ field }) => (
            <InputField
              label="Reason (required)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.reason?.message}
              multiline
              maxLength={500}
              placeholder={
                decision === 'reject'
                  ? 'Why is this payment being rejected? The student will see this.'
                  : 'Why does this need a second look?'
              }
            />
          )}
        />
        {formError ? (
          <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button
          label={decision === 'reject' ? 'Reject payment' : 'Flag payment'}
          variant="destructive"
          className="mt-4"
          onPress={onSubmit}
          loading={mutation.isPending}
        />
        <Button label="Never mind" variant="secondary" className="mb-2 mt-3" onPress={handleClose} disabled={mutation.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}
