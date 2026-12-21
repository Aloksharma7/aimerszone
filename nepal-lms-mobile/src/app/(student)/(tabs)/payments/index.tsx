import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { Banner, showToast } from '@/components/ui/toast';
import { StatusPill } from '@/components/ui/badge';
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE, PaymentCard } from '@/components/payments/payment-card';
import { COLORS } from '@/constants/theme';
import { usePaymentProofMutation, usePaymentsQuery } from '@/hooks/use-payments';
import { resolveAssetUrl } from '@/lib/api/assets';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { Payment, PaymentStatus } from '@/types/lms';

type FilterOption = 'All' | 'Pending' | 'Approved' | 'Rejected';

/**
 * No documented server-side status filter on `GET /student/payments`
 * (API-CONTRACT.md) — the segmented control filters client-side across
 * every page loaded so far, rather than guessing an unsupported query
 * param. `refunded` has no tab of its own; it's grouped under Approved
 * since a refund implies the payment was approved first, and `draft` (a
 * payment record with no submission yet) is grouped under Pending.
 */
const FILTER_STATUSES: Record<FilterOption, Set<PaymentStatus> | null> = {
  All: null,
  Pending: new Set(['draft', 'submitted', 'under_review']),
  Approved: new Set(['approved', 'refunded']),
  Rejected: new Set(['rejected', 'cancelled']),
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between" style={{ gap: 12 }}>
      <AppText variant="caption" className="text-text-secondary">
        {label}
      </AppText>
      <AppText variant="body-emphasis" className="flex-1 text-right" numberOfLines={2}>
        {value}
      </AppText>
    </View>
  );
}

/** Payments (Payments tab) — DESIGN-SYSTEM.md §8.4. Real `GET /student/payments` list, paginated via FlashList + `useInfiniteQuery`. */
export default function PaymentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<FilterOption>('All');
  const [selected, setSelected] = useState<Payment | null>(null);
  const payments = usePaymentsQuery();
  const proof = usePaymentProofMutation();

  const allPayments = useMemo(() => payments.data?.pages.flatMap((page) => page.items) ?? [], [payments.data]);
  const filtered = useMemo(() => {
    const statuses = FILTER_STATUSES[filter];
    return statuses ? allPayments.filter((payment) => statuses.has(payment.status)) : allPayments;
  }, [allPayments, filter]);

  function handlePressPayment(payment: Payment) {
    if (payment.status === 'approved' && payment.receiptId) {
      router.push(`/(student)/receipts/${payment.receiptId}`);
      return;
    }
    setSelected(payment);
  }

  async function handleViewProof(payment: Payment) {
    try {
      const destination = await proof.mutateAsync(payment.id);
      // Signed proof URLs come back relative to the API (backend serves web
      // via same-origin proxying) — must prefix with the API origin for a
      // native app to actually open them. Safe no-op if already absolute.
      const url = resolveAssetUrl(destination.url);
      if (!url) throw new Error('No proof link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      showToast((error as { message?: string })?.message ?? 'Unable to open the proof right now.', 'danger');
    }
  }

  return (
    <View className="flex-1 bg-background">
      <View style={{ paddingTop: insets.top }} className="border-b border-border bg-surface px-5">
        <View className="h-14 flex-row items-center justify-between">
          <AppText variant="heading-lg">Payments</AppText>
          <Pressable onPress={() => router.push('/(student)/receipts')}>
            <AppText variant="label" className="text-accent-600">
              Receipts
            </AppText>
          </Pressable>
        </View>
      </View>
      <View className="px-5 pb-4 pt-4">
        <SegmentedControl
          options={['All', 'Pending', 'Approved', 'Rejected']}
          value={filter}
          onChange={(value) => setFilter(value as FilterOption)}
        />
      </View>

      {payments.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : payments.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700">
            {payments.error.message}
          </AppText>
          <Button label="Try again" onPress={() => payments.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="credit-card"
          title={filter === 'All' ? 'No payments yet' : `No ${filter.toLowerCase()} payments`}
          description={
            filter === 'All' ? 'Payments you submit for a batch will show up here.' : 'Nothing in this category right now.'
          }
        />
      ) : (
        <FlashList<Payment>
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 96 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => <PaymentCard payment={item} onPress={() => handlePressPayment(item)} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (payments.hasNextPage && !payments.isFetchingNextPage) void payments.fetchNextPage();
          }}
          ListFooterComponent={payments.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null}
        />
      )}

      <Fab onPress={() => router.push('/(student)/catalogue')} />

      <BottomSheet visible={Boolean(selected)} onClose={() => setSelected(null)}>
        {selected ? (
          <View style={{ gap: 16, paddingBottom: 8 }}>
            <View className="flex-row items-center justify-between">
              <AppText variant="heading-sm" numeric>
                {formatNpr(selected.submittedAmountNpr ?? selected.expectedAmountNpr)}
              </AppText>
              <StatusPill label={PAYMENT_STATUS_LABEL[selected.status]} tone={PAYMENT_STATUS_TONE[selected.status]} />
            </View>
            <View style={{ gap: 10 }}>
              <DetailRow label="Course" value={[selected.courseTitle, selected.batchTitle].filter(Boolean).join(' • ') || '—'} />
              <DetailRow label="Payment method" value={selected.paymentMethod ?? '—'} />
              {selected.transactionReference ? <DetailRow label="Reference" value={selected.transactionReference} /> : null}
              <DetailRow label="Submitted" value={formatDate(selected.submittedAt)} />
            </View>
            {selected.rejectionReason ? <Banner message={selected.rejectionReason} tone="danger" /> : null}
            {selected.proofPreviewAvailable ? (
              <Button label="View proof" variant="secondary" onPress={() => handleViewProof(selected)} loading={proof.isPending} />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}
