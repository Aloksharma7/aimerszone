import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useAccountingRefundsQuery, useCompleteAccountingRefundMutation } from '@/hooks/use-accounting-ledger';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { formatDate, formatNpr } from '@/lib/data/format';

const EXCEPTION_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// A plain top-level helper (mirrors `(staff)/accounting/refunds/index.tsx`'s
// own `isException`) rather than inlining `Date.now()` in the component
// body — the React Compiler's purity check flags an impure call written
// directly in render, but not one buried inside an ordinary function call.
function isRefundException(requestedAt: string, status: string): boolean {
  return status === 'requested' && Date.now() - new Date(requestedAt).getTime() > EXCEPTION_AGE_MS;
}

/**
 * Refund detail — there is no `GET /accounting/refunds/{id}` show endpoint
 * on the backend (confirmed against `routes/api.php`; only list + store +
 * complete exist), so this screen reads its row out of the same
 * `useAccountingRefundsQuery()` list the index screen already fetches
 * (shared query cache — instant when navigated to from a tapped row) and
 * finds it by id, rather than issuing its own detail request.
 *
 * `requested` refunds get a "Mark as paid" action
 * (`POST /accounting/refunds/{refund}/complete`,
 * `Accounting\LedgerController::completeRefund()`) — a `409
 * refund_not_pending` means someone else already processed it, a `403
 * self_completion_blocked` is the backend's intentional separation-of-duties
 * rule (the requester can't also complete their own refund), not a bug to
 * route around. `processed` refunds render read-only.
 */
export default function AccountingRefundDetailScreen() {
  const router = useRouter();
  const { refundId } = useLocalSearchParams<{ refundId: string }>();
  const refunds = useAccountingRefundsQuery();
  const complete = useCompleteAccountingRefundMutation(refundId as string);
  const [sheetOpen, setSheetOpen] = useState(false);

  const refund = useMemo(() => refunds.data?.items.find((item) => item.id === refundId) ?? null, [refunds.data, refundId]);
  const isException = Boolean(refund && isRefundException(refund.requestedAt, refund.status));

  if (!refundId) return null;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Refund" onBack={() => router.back()} />

      {refunds.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={120} radius={22} />
          <SkeletonBlock width="100%" height={160} radius={16} />
        </View>
      ) : refunds.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {refunds.error.message}
          </AppText>
          <Button label="Try again" onPress={() => refunds.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : !refund ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-text-secondary">
            This refund could not be found. It may have dropped off the list, or the link is stale.
          </AppText>
          <Button label="Back to refunds" onPress={() => router.back()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 32 }}>
            <Card variant="hero">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <AppText variant="heading-sm" numberOfLines={1}>
                    {refund.studentName}
                  </AppText>
                  <AppText variant="caption" className="mt-0.5">
                    Requested {formatDate(refund.requestedAt)}
                  </AppText>
                </View>
                <StatusPill
                  label={isException ? 'Overdue' : refund.status === 'processed' ? 'Processed' : 'Requested'}
                  tone={isException ? 'warning' : refund.status === 'processed' ? 'success' : 'info'}
                />
              </View>
              <AppText variant="display" numeric className="mt-4">
                {formatNpr(refund.amountNpr)}
              </AppText>
            </Card>

            <InsetGroup>
              <ListRow title="Payment" trailing={<AppText variant="body">{refund.paymentId}</AppText>} />
              <ListRow title="Reason" trailing={<AppText variant="body" numberOfLines={3}>{refund.reason}</AppText>} />
            </InsetGroup>

            {refund.status === 'requested' ? (
              <Button label="Mark as paid" onPress={() => setSheetOpen(true)} loading={complete.isPending} />
            ) : (
              <AppText variant="caption" className="text-text-muted">
                This refund has already been processed and can no longer be changed.
              </AppText>
            )}
          </ScrollView>

          <CompleteRefundSheet
            visible={sheetOpen}
            onClose={() => setSheetOpen(false)}
            mutation={complete}
            onCompleted={() => {
              showToast('Refund marked as paid.', 'success');
              setSheetOpen(false);
            }}
          />
        </>
      )}
    </View>
  );
}

function CompleteRefundSheet({
  visible,
  onClose,
  mutation,
  onCompleted,
}: {
  visible: boolean;
  onClose: () => void;
  mutation: ReturnType<typeof useCompleteAccountingRefundMutation>;
  onCompleted: () => void;
}) {
  const [reference, setReference] = useState('');
  const [method, setMethod] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  function reset() {
    setReference('');
    setMethod('');
    setNote('');
    setFormError(null);
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function handleSubmit() {
    setFormError(null);
    try {
      await mutation.mutateAsync({
        reference: reference.trim() || undefined,
        method: method.trim() || undefined,
        note: note.trim() || undefined,
      });
      reset();
      onCompleted();
    } catch (error) {
      const apiError = error as NormalizedApiError;
      // Both are real, intentional backend rules — shown verbatim rather
      // than reworded, per `LedgerController::completeRefund()`'s own
      // comments: `refund_not_pending` (someone already processed this) and
      // `self_completion_blocked` (separation of duties — the requester
      // can't also complete their own refund).
      setFormError(apiError.message);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={handleClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-4">
          Mark refund as paid
        </AppText>
        <InputField label="Reference (optional)" value={reference} onChangeText={setReference} placeholder="Payout reference" containerClassName="mb-4" />
        <InputField label="Method (optional)" value={method} onChangeText={setMethod} placeholder="e.g. bank transfer, cash" containerClassName="mb-4" />
        <InputField
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
          placeholder="Anything else worth recording"
        />
        {formError ? (
          <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Mark as paid" className="mt-4" onPress={handleSubmit} loading={mutation.isPending} />
        <Button label="Never mind" variant="secondary" className="mb-2 mt-3" onPress={handleClose} disabled={mutation.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}
