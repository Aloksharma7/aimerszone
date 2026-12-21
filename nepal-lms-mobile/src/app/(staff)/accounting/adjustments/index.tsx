import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { RefreshControl, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useAccountingAdjustmentsQuery } from '@/hooks/use-accounting-ledger';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { AccountingAdjustmentItem, AccountingAdjustmentType } from '@/types/lms';

const TYPE_LABEL: Record<AccountingAdjustmentType, string> = {
  discount: 'Discount',
  waiver: 'Waiver',
  penalty: 'Penalty',
  correction: 'Correction',
};

function StatCell({ label, value }: { label: string; value: string | number }) {
  return (
    <View className="flex-1 items-center justify-center px-2 py-3">
      <AppText variant="heading" numeric>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5 text-center">
        {label}
      </AppText>
    </View>
  );
}

/**
 * Accounting — Adjustments (discounts/waivers/penalties/corrections against
 * an already-`approved` payment). `GET /accounting/adjustments`
 * (`Accounting\LedgerController::adjustments()`), `payments.view`-gated.
 *
 * The three metrics this endpoint returns (`pending`/`completed_month`/
 * `refunded_month_npr`) are a confirmed backend quirk — they're actually
 * computed from `Refund`, not `LedgerAdjustment` — but shown here verbatim
 * per the task's instruction to use them as-is rather than "fix" a guess
 * client-side.
 */
export default function AccountingAdjustmentsScreen() {
  const router = useRouter();
  const adjustments = useAccountingAdjustmentsQuery();

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar
        title="Adjustments"
        onBack={() => router.back()}
        trailingIcon="plus"
        onPressTrailing={() => router.push('/(staff)/accounting/adjustments/new' as never)}
      />

      {adjustments.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : adjustments.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {adjustments.error.message}
          </AppText>
          <Button label="Try again" onPress={() => adjustments.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<AccountingAdjustmentItem>
          data={adjustments.data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl refreshing={adjustments.isRefetching} onRefresh={() => adjustments.refetch()} tintColor={COLORS.accent[600]} />
          }
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={
            <View className="mb-4 flex-row items-stretch rounded-md border border-border bg-surface">
              <StatCell label="Pending" value={adjustments.data.metrics.pending} />
              <View className="w-px bg-border" />
              <StatCell label="Completed this month" value={adjustments.data.metrics.completedMonth} />
              <View className="w-px bg-border" />
              <StatCell label="Refunded this month" value={formatNpr(adjustments.data.metrics.refundedMonthNpr)} />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="percent"
              title="No adjustments yet"
              description="Discounts, waivers, penalties and corrections you record will show up here."
              action={{ label: 'New adjustment', onPress: () => router.push('/(staff)/accounting/adjustments/new' as never) }}
            />
          }
          renderItem={({ item }) => (
            <Card variant="standard">
              <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                <View className="flex-1">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.studentName}
                  </AppText>
                  <AppText variant="caption" numberOfLines={2} className="mt-0.5">
                    {item.reason}
                  </AppText>
                </View>
                <AppText
                  variant="body-emphasis"
                  numeric
                  className={item.amountNpr < 0 ? 'text-success-700 dark:text-success-500' : 'text-danger-700 dark:text-danger-500'}
                >
                  {item.amountNpr < 0 ? '-' : '+'}
                  {formatNpr(Math.abs(item.amountNpr))}
                </AppText>
              </View>
              <View className="mt-2 flex-row items-center justify-between">
                <AppText variant="caption" className="text-text-secondary">
                  {TYPE_LABEL[item.type]}
                </AppText>
                <AppText variant="caption" numeric>
                  {formatDate(item.createdAt)}
                </AppText>
              </View>
            </Card>
          )}
        />
      )}
    </View>
  );
}
