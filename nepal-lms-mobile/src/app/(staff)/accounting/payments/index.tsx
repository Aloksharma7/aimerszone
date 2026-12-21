import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { InputField } from '@/components/ui/input';
import { ChipTabs } from '@/components/ui/segmented-control';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE } from '@/components/payments/payment-card';
import { COLORS } from '@/constants/theme';
import { useAccountingPaymentsQuery } from '@/hooks/use-accounting-payments';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { AccountingPaymentQueueItem } from '@/types/lms';

const STATUS_OPTIONS = ['All', 'Submitted', 'Under review', 'Approved', 'Rejected'] as const;
type StatusOption = (typeof STATUS_OPTIONS)[number];

const STATUS_TO_QUERY: Record<StatusOption, string> = {
  All: '',
  Submitted: 'submitted',
  'Under review': 'under_review',
  Approved: 'approved',
  Rejected: 'rejected',
};

/** Debounces the raw text input so a keystroke doesn't fire a new `GET /accounting/payments?q=` request on every character — matches `(staff)/students/index.tsx`. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * Accounting — payment review queue. `GET /accounting/payments`
 * (`Accounting\PaymentController::index()`), `payments.view`-gated,
 * status-filterable and searchable (`?q=`, matched against the payer's
 * name), paginated via `FlashList` + `useInfiniteQuery`. This is the
 * accountant's decision queue — a different permission/portal from
 * `(staff)/payment-submissions` (staff capturing a payment on a student's
 * behalf), which this screen deliberately does not touch.
 */
export default function AccountingPaymentsScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusOption, setStatusOption] = useState<StatusOption>('All');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const payments = useAccountingPaymentsQuery(STATUS_TO_QUERY[statusOption], debouncedSearch);

  const rows = useMemo(() => payments.data?.pages.flatMap((page) => page.items) ?? [], [payments.data]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Payment review" onBack={() => router.back()} />

      <View className="px-5 pb-3 pt-4">
        <InputField placeholder="Search by student name" value={search} onChangeText={setSearch} returnKeyType="search" autoCorrect={false} />
      </View>
      <ChipTabs options={[...STATUS_OPTIONS]} value={statusOption} onChange={(value) => setStatusOption(value as StatusOption)} className="mb-3" />

      {payments.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : payments.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {payments.error.message}
          </AppText>
          <Button label="Try again" onPress={() => payments.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="check-circle"
          title="No payments to review"
          description={debouncedSearch ? 'Try a different search term.' : 'Payments awaiting a decision will show up here.'}
          action={debouncedSearch ? { label: 'Clear search', onPress: () => setSearch('') } : undefined}
        />
      ) : (
        <FlashList<AccountingPaymentQueueItem>
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (payments.hasNextPage && !payments.isFetchingNextPage) void payments.fetchNextPage();
          }}
          ListFooterComponent={
            payments.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null
          }
          renderItem={({ item }) => (
            <Card variant="standard" onPress={() => router.push(`/(staff)/accounting/payments/${item.id}` as never)}>
              <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                <View className="flex-1">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.studentName}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                    {[item.courseTitle, item.batchTitle].filter(Boolean).join(' • ')}
                  </AppText>
                </View>
                <StatusPill label={PAYMENT_STATUS_LABEL[item.status]} tone={PAYMENT_STATUS_TONE[item.status]} />
              </View>
              <View className="mt-2 flex-row items-center justify-between">
                <AppText variant="body-emphasis" numeric>
                  {formatNpr(item.submittedAmountNpr)}
                </AppText>
                <AppText variant="caption" numeric>
                  {formatDate(item.submittedAt)}
                </AppText>
              </View>
              {item.riskLabel !== 'Normal' ? (
                <AppText variant="caption" className="mt-1 text-warning-700 dark:text-warning-500">
                  {item.riskLabel}
                </AppText>
              ) : null}
            </Card>
          )}
        />
      )}
    </View>
  );
}
