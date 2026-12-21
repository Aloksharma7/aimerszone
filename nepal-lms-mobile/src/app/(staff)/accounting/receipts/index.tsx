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
import { useAccountingReceiptsQuery } from '@/hooks/use-accounting-ledger';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { AccountingReceiptItem } from '@/types/lms';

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
 * Accounting — Receipts. `GET /accounting/receipts`
 * (`Accounting\LedgerController::receipts()`), `receipts.view`-gated,
 * institution-wide and read-only — not the student portal's own "my
 * receipts" feature (a different screen against a different, student-scoped
 * endpoint). Non-paginated (capped server-side at 100, no page param), same
 * `{ items, metrics }` single-shot shape as Adjustments/Refunds, so this
 * mirrors those screens' stat-strip + `FlashList` pattern. There's no
 * per-receipt detail screen — the list row already shows everything
 * (student, course, amount, date), and there's no `GET
 * /accounting/receipts/{id}` show endpoint on the backend to fetch more.
 */
export default function AccountingReceiptsScreen() {
  const router = useRouter();
  const receipts = useAccountingReceiptsQuery();

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Receipts" onBack={() => router.back()} />

      {receipts.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : receipts.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {receipts.error.message}
          </AppText>
          <Button label="Try again" onPress={() => receipts.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<AccountingReceiptItem>
          data={receipts.data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl refreshing={receipts.isRefetching} onRefresh={() => receipts.refetch()} tintColor={COLORS.accent[600]} />
          }
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={
            <View className="mb-4 flex-row items-stretch rounded-md border border-border bg-surface">
              <StatCell label="Issued today" value={receipts.data.metrics.today} />
              <View className="w-px bg-border" />
              <StatCell label="Issued this month" value={receipts.data.metrics.month} />
              <View className="w-px bg-border" />
              <StatCell label="Adjusted this month" value={receipts.data.metrics.adjusted} />
            </View>
          }
          ListEmptyComponent={
            <EmptyState icon="file-text" title="No receipts yet" description="Receipts issued for approved payments will show up here." />
          }
          renderItem={({ item }) => (
            <Card variant="standard">
              <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                <View className="flex-1">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.studentName}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                    {item.courseTitle}
                  </AppText>
                </View>
                <AppText variant="body-emphasis" numeric>
                  {formatNpr(item.amountNpr)}
                </AppText>
              </View>
              <View className="mt-2 flex-row items-center justify-between">
                <AppText variant="caption" className="text-text-secondary">
                  Payment {item.paymentId}
                </AppText>
                <AppText variant="caption" numeric>
                  {formatDate(item.issuedAt)}
                </AppText>
              </View>
            </Card>
          )}
        />
      )}
    </View>
  );
}
