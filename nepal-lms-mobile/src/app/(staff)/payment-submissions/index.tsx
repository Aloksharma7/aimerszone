import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ChipTabs } from '@/components/ui/segmented-control';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE } from '@/components/payments/payment-card';
import { COLORS } from '@/constants/theme';
import { useStaffPaymentSubmissionsQuery } from '@/hooks/use-staff-payments';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { StaffPaymentSubmission } from '@/types/lms';

const STATUS_OPTIONS = ['All', 'Draft', 'Submitted', 'Approved', 'Rejected'] as const;
type StatusOption = (typeof STATUS_OPTIONS)[number];

const STATUS_TO_QUERY: Record<StatusOption, string> = {
  All: '',
  Draft: 'draft',
  Submitted: 'submitted',
  Approved: 'approved',
  Rejected: 'rejected',
};

/**
 * Payment submissions — `GET /staff/payment-submissions`
 * (`Staff\PaymentSubmissionController::index()`). This is what staff have
 * captured on students' behalf, not the accounting review queue (a
 * different permission/portal) — read-only + "resend notification" here,
 * no approve/reject.
 */
export default function StaffPaymentSubmissionsScreen() {
  const router = useRouter();
  const [statusOption, setStatusOption] = useState<StatusOption>('All');
  const payments = useStaffPaymentSubmissionsQuery(STATUS_TO_QUERY[statusOption]);

  const rows = useMemo(() => payments.data?.pages.flatMap((page) => page.items) ?? [], [payments.data]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Payment submissions" onBack={() => router.back()} />

      <ChipTabs options={[...STATUS_OPTIONS]} value={statusOption} onChange={(value) => setStatusOption(value as StatusOption)} className="mb-3 pt-4" />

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
        <EmptyState icon="credit-card" title="No payment submissions" description="Payments you record at the counter will show up here." />
      ) : (
        <FlashList<StaffPaymentSubmission>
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
            <Card variant="standard" onPress={() => router.push(`/(staff)/payment-submissions/${item.id}` as never)}>
              <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                <View className="flex-1">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.studentName ?? 'Student'}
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
