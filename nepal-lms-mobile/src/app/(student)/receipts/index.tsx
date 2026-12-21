import { Feather } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useReceiptsQuery } from '@/hooks/use-receipts';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { Receipt } from '@/types/lms';

type RowPosition = 'only' | 'first' | 'middle' | 'last';

type Row = { type: 'header'; key: string; label: string } | { type: 'receipt'; key: string; receipt: Receipt; position: RowPosition };

/** DESIGN-SYSTEM.md §8.5's "flat rows inside date-grouped inset groups" — each month's rows share one continuous bordered outline (rounded only at the group's own top/bottom edge) rather than each row being its own separate card. */
const POSITION_CLASS: Record<RowPosition, string> = {
  only: 'rounded-md border border-border',
  first: 'rounded-t-md border-x border-t border-b border-border',
  middle: 'border-x border-b border-border',
  last: 'rounded-b-md border-x border-b border-border',
};

function monthGroupLabel(iso: string): string {
  return formatDate(iso, { month: 'long', year: 'numeric' }).toUpperCase();
}

/** A payment has no server-exposed "receipt number" field (API-CONTRACT.md's `ApiReceipt` only carries `payment_reference`) — the closest stand-in, falling back to a short slice of the receipt id when even that's missing. */
function receiptNumber(receipt: Receipt): string {
  return receipt.paymentReference ?? receipt.id.slice(0, 8).toUpperCase();
}

/**
 * Receipts (list) — DESIGN-SYSTEM.md §8.5. Reached from Payments' "Receipts"
 * link or an approved payment card. Real `GET /student/receipts`, paginated
 * via FlashList + `useInfiniteQuery` (same shape as the Payments screen),
 * grouped by issue month.
 */
export default function ReceiptsScreen() {
  const router = useRouter();
  const receipts = useReceiptsQuery();
  const { textMuted } = useThemeColors();

  const allReceipts = useMemo(() => receipts.data?.pages.flatMap((page) => page.items) ?? [], [receipts.data]);

  const rows = useMemo<Row[]>(() => {
    if (allReceipts.length === 0) return [];
    const groups: { label: string; receipts: Receipt[] }[] = [];
    for (const receipt of allReceipts) {
      const label = monthGroupLabel(receipt.issuedAt);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.label === label) {
        lastGroup.receipts.push(receipt);
      } else {
        groups.push({ label, receipts: [receipt] });
      }
    }
    const result: Row[] = [];
    for (const group of groups) {
      result.push({ type: 'header', key: `header-${group.label}`, label: group.label });
      group.receipts.forEach((receipt, index) => {
        let position: RowPosition;
        if (group.receipts.length === 1) position = 'only';
        else if (index === 0) position = 'first';
        else if (index === group.receipts.length - 1) position = 'last';
        else position = 'middle';
        result.push({ type: 'receipt', key: receipt.id, receipt, position });
      });
    }
    return result;
  }, [allReceipts]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Receipts" onBack={() => router.back()} />

      {receipts.isPending ? (
        <View style={{ gap: 8 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : receipts.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700">
            {receipts.error.message}
          </AppText>
          <Button label="Try again" onPress={() => receipts.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState icon="file" title="No receipts yet" description="Receipts for your approved payments will show up here." />
      ) : (
        <FlashList<Row>
          data={rows}
          keyExtractor={(row) => row.key}
          getItemType={(row) => row.type}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
          renderItem={({ item: row }) =>
            row.type === 'header' ? (
              <AppText variant="overline" className="pb-2 pt-4">
                {row.label}
              </AppText>
            ) : (
              <View className={`overflow-hidden bg-surface ${POSITION_CLASS[row.position]}`}>
                <ListRow
                  title={`Receipt ${receiptNumber(row.receipt)}`}
                  subtitle={
                    [row.receipt.courseTitle, formatDate(row.receipt.issuedAt, { day: 'numeric', month: 'short' })]
                      .filter(Boolean)
                      .join(' • ')
                  }
                  onPress={() => router.push(`/(student)/receipts/${row.receipt.id}`)}
                  trailing={
                    <View className="flex-row items-center" style={{ gap: 8 }}>
                      <AppText variant="body-emphasis" numeric>
                        {formatNpr(row.receipt.amountNpr)}
                      </AppText>
                      <Feather name="download" size={18} color={textMuted} />
                    </View>
                  }
                />
              </View>
            )
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (receipts.hasNextPage && !receipts.isFetchingNextPage) void receipts.fetchNextPage();
          }}
          ListFooterComponent={receipts.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null}
        />
      )}
    </View>
  );
}
