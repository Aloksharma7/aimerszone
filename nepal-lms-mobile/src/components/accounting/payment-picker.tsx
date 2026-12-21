import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useAccountingPaymentsQuery } from '@/hooks/use-accounting-payments';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { AccountingPaymentQueueItem } from '@/types/lms';

/** Debounces the raw text input the same way `(staff)/accounting/payments/index.tsx` does. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export type PaymentPickerProps = {
  label?: string;
  value: AccountingPaymentQueueItem | null;
  onChange: (payment: AccountingPaymentQueueItem) => void;
  error?: string;
};

/**
 * Reusable "pick an approved payment" control for the Adjustments and
 * Refunds "new" forms — both corrections are always against a payment
 * that's already `approved`, and there's no dedicated search-payments
 * endpoint beyond `GET /accounting/payments?status=approved&q=`, the same
 * queue endpoint the payment-review screen already uses. This exists so
 * neither form ever needs the accountant to hand-type a payment id for an
 * irreversible financial action — they search by student name and pick
 * from an unambiguous result (name, amount, course/batch).
 */
export function PaymentPicker({ label = 'Payment', value, onChange, error }: PaymentPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <AppText variant="label" className="mb-2 text-text-secondary">
        {label}
      </AppText>
      <Pressable
        onPress={() => setOpen(true)}
        className="flex-row items-center justify-between rounded-xs border-[1.5px] border-border-strong bg-surface-sunken px-4 py-3"
      >
        {value ? (
          <View className="flex-1 pr-2">
            <AppText variant="body" numberOfLines={1}>
              {value.studentName}
            </AppText>
            <AppText variant="caption" numberOfLines={1} className="mt-0.5">
              {[value.courseTitle, value.batchTitle].filter(Boolean).join(' • ')} · {formatNpr(value.submittedAmountNpr)}
            </AppText>
          </View>
        ) : (
          <AppText variant="body" className="text-text-muted">
            Select an approved payment
          </AppText>
        )}
        <AppText variant="label" className="text-accent-600 dark:text-accent-500">
          {value ? 'Change' : 'Select'}
        </AppText>
      </Pressable>
      {error ? (
        <AppText variant="caption" className="mt-1 text-danger-700 dark:text-danger-500">
          {error}
        </AppText>
      ) : null}
      <PaymentPickerSheet
        visible={open}
        onClose={() => setOpen(false)}
        onSelect={(payment) => {
          onChange(payment);
          setOpen(false);
        }}
      />
    </View>
  );
}

function PaymentPickerSheet({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (payment: AccountingPaymentQueueItem) => void;
}) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim(), 350);
  // Fixed to `approved` — a correction is only ever valid against an
  // already-approved payment (`409 payment_not_approved` otherwise), so the
  // picker never surfaces a payment that would just bounce back as an error.
  const payments = useAccountingPaymentsQuery('approved', debouncedQuery);
  const rows = useMemo(() => payments.data?.pages.flatMap((page) => page.items) ?? [], [payments.data]);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <AppText variant="heading-sm" className="mb-3">
        Select an approved payment
      </AppText>
      <InputField
        placeholder="Search by student name"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
        containerClassName="mb-3"
      />
      <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
        {payments.isPending ? (
          <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} />
        ) : payments.isError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {payments.error.message}
          </AppText>
        ) : rows.length === 0 ? (
          <AppText variant="body" className="text-text-secondary">
            No approved payments found.
          </AppText>
        ) : (
          <View style={{ gap: 8, paddingBottom: 8 }}>
            {rows.map((payment) => (
              <Pressable
                key={payment.id}
                onPress={() => onSelect(payment)}
                className="rounded-sm border border-border px-3 py-3 active:bg-surface-sunken"
              >
                <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                  <View className="flex-1">
                    <AppText variant="body-emphasis" numberOfLines={1}>
                      {payment.studentName}
                    </AppText>
                    <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                      {[payment.courseTitle, payment.batchTitle].filter(Boolean).join(' • ')}
                    </AppText>
                  </View>
                  <AppText variant="body-emphasis" numeric>
                    {formatNpr(payment.submittedAmountNpr)}
                  </AppText>
                </View>
                <AppText variant="caption" numeric className="mt-1 text-text-muted">
                  {formatDate(payment.submittedAt)}
                </AppText>
              </Pressable>
            ))}
            {payments.hasNextPage ? (
              <Button
                label={payments.isFetchingNextPage ? 'Loading…' : 'Load more'}
                variant="secondary"
                onPress={() => void payments.fetchNextPage()}
                loading={payments.isFetchingNextPage}
              />
            ) : null}
          </View>
        )}
      </ScrollView>
    </BottomSheet>
  );
}
