import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { RefreshControl, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useAccountingRefundsQuery } from '@/hooks/use-accounting-ledger';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { AccountingRefundItem } from '@/types/lms';

// Requested 7+ days ago and still not processed (`refunds()`'s own
// `exceptions` definition) — the same age threshold, computed client-side
// per-row so each exception row can get its own warning treatment rather
// than only knowing the total count from `metrics.exceptions`.
const EXCEPTION_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function isException(item: AccountingRefundItem): boolean {
  return item.status === 'requested' && Date.now() - new Date(item.requestedAt).getTime() > EXCEPTION_AGE_MS;
}

function StatCell({ label, value, tone }: { label: string; value: string | number; tone?: 'warning' }) {
  return (
    <View className="flex-1 items-center justify-center px-2 py-3">
      <AppText variant="heading" numeric className={tone === 'warning' ? 'text-warning-700 dark:text-warning-500' : undefined}>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5 text-center">
        {label}
      </AppText>
    </View>
  );
}

/**
 * Accounting — Refunds. `GET /accounting/refunds`
 * (`Accounting\LedgerController::refunds()`), `payments.view`-gated. A
 * `requested` refund still needs a separate person to mark it "paid" (see
 * `[refundId].tsx`'s "Mark as paid" / separation-of-duties rule); this list
 * calls out `exceptions` (requested 7+ days ago, still unprocessed) with a
 * warning-tone stat and a matching pill per row, since those are the ones
 * that need chasing.
 */
export default function AccountingRefundsScreen() {
  const router = useRouter();
  const refunds = useAccountingRefundsQuery();

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar
        title="Refunds"
        onBack={() => router.back()}
        trailingIcon="plus"
        onPressTrailing={() => router.push('/(staff)/accounting/refunds/new' as never)}
      />

      {refunds.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : refunds.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {refunds.error.message}
          </AppText>
          <Button label="Try again" onPress={() => refunds.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<AccountingRefundItem>
          data={refunds.data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refunds.isRefetching} onRefresh={() => refunds.refetch()} tintColor={COLORS.accent[600]} />}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={
            <View className="mb-4 flex-row items-stretch rounded-md border border-border bg-surface">
              <StatCell label="Pending" value={refunds.data.metrics.pending} />
              <View className="w-px bg-border" />
              <StatCell label="Completed this month" value={refunds.data.metrics.completedMonth} />
              <View className="w-px bg-border" />
              <StatCell label="Refunded this month" value={formatNpr(refunds.data.metrics.completedAmountNpr)} />
              <View className="w-px bg-border" />
              <StatCell label="Exceptions" value={refunds.data.metrics.exceptions} tone={refunds.data.metrics.exceptions > 0 ? 'warning' : undefined} />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="rotate-ccw"
              title="No refunds yet"
              description="Refunds you request against an approved payment will show up here."
              action={{ label: 'New refund', onPress: () => router.push('/(staff)/accounting/refunds/new' as never) }}
            />
          }
          renderItem={({ item }) => {
            const exception = isException(item);
            return (
              <Card
                variant="standard"
                onPress={() => router.push(`/(staff)/accounting/refunds/${item.id}` as never)}
                className={exception ? 'border border-warning-500' : undefined}
              >
                <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                  <View className="flex-1">
                    <AppText variant="body-emphasis" numberOfLines={1}>
                      {item.studentName}
                    </AppText>
                    <AppText variant="caption" numberOfLines={2} className="mt-0.5">
                      {item.reason}
                    </AppText>
                  </View>
                  <StatusPill
                    label={exception ? 'Overdue' : item.status === 'processed' ? 'Processed' : 'Requested'}
                    tone={exception ? 'warning' : item.status === 'processed' ? 'success' : 'info'}
                  />
                </View>
                <View className="mt-2 flex-row items-center justify-between">
                  <AppText variant="body-emphasis" numeric>
                    {formatNpr(item.amountNpr)}
                  </AppText>
                  <AppText variant="caption" numeric>
                    {formatDate(item.requestedAt)}
                  </AppText>
                </View>
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}
