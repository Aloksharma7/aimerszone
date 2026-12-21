import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { PaymentPicker } from '@/components/accounting/payment-picker';
import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useCreateAccountingAdjustmentMutation } from '@/hooks/use-accounting-ledger';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { AccountingAdjustmentType, AccountingPaymentQueueItem } from '@/types/lms';

const TYPE_OPTIONS: { value: AccountingAdjustmentType; label: string }[] = [
  { value: 'discount', label: 'Discount' },
  { value: 'waiver', label: 'Waiver' },
  { value: 'penalty', label: 'Penalty' },
  { value: 'correction', label: 'Correction' },
];

const schema = z.object({
  paymentId: z.string().min(1, 'Select a payment'),
  // Kept as a plain validated string (mirrors `paymentMethod` in
  // `(staff)/students/[studentId]/enroll.tsx`) rather than `z.enum` so the
  // chip row's "nothing selected yet" state has a real default value to sit
  // in — the four options above are the only values a chip can ever set.
  type: z.string().min(1, 'Select a type'),
  // Backend validates `integer|min:1|max:10000000` — mirrored here so the
  // form fails the same way before a round trip.
  amountNpr: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Whole rupees only')
    .refine((value) => Number(value) >= 1 && Number(value) <= 10000000, 'Enter an amount between 1 and 10,000,000'),
  reason: z.string().trim().min(10, 'At least 10 characters').max(500, 'Keep this under 500 characters'),
  // "An adjustment without an approval reference is not auditable" — the
  // backend's own comment on this field, `min:3|max:120`.
  authorizationReference: z.string().trim().min(3, 'At least 3 characters').max(120, 'Keep this under 120 characters'),
});

type FormValues = z.infer<typeof schema>;

/**
 * New Adjustment — `POST /accounting/adjustments`
 * (`Accounting\LedgerController::storeAdjustment()`), `payments.adjust`-gated.
 * Pick an approved payment via `PaymentPicker` -> type (chip-select, one of
 * the four canonical values the backend's `normalizeType()` accepts) ->
 * amount -> reason -> authorization reference. Nothing here edits the
 * original payment — this posts a brand new, independently auditable ledger
 * row referencing it.
 */
export default function NewAccountingAdjustmentScreen() {
  const router = useRouter();
  const createAdjustment = useCreateAccountingAdjustmentMutation();
  const [selectedPayment, setSelectedPayment] = useState<AccountingPaymentQueueItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { paymentId: '', type: '', amountNpr: '', reason: '', authorizationReference: '' },
  });

  function handleSelectPayment(payment: AccountingPaymentQueueItem) {
    setSelectedPayment(payment);
    setValue('paymentId', payment.id);
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createAdjustment.mutateAsync({
        paymentId: values.paymentId,
        type: values.type as AccountingAdjustmentType,
        amountNpr: Number(values.amountNpr),
        reason: values.reason.trim(),
        authorizationReference: values.authorizationReference.trim(),
      });
      showToast('Adjustment recorded.', 'success');
      router.back();
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'adjustment_exceeds_payment') {
        // "This would discount or waive more than was actually paid" —
        // points at the amount field since that's the specific thing to
        // change, but shows the backend's own message verbatim.
        setError('amountNpr', { message: apiError.message });
        return;
      }
      if (apiError.code === 'payment_not_approved') {
        // The picked payment's state changed since it was searched (e.g.
        // decided differently in another session) — a form-level banner
        // since there's no single field to blame.
        setFormError(apiError.message);
        return;
      }
      if (apiError.code === 'validation_failed' && apiError.validation) {
        setFormError(Object.values(apiError.validation)[0]?.[0] ?? apiError.message);
        return;
      }
      setFormError(apiError.message);
    }
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="New adjustment" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <PaymentPicker value={selectedPayment} onChange={handleSelectPayment} error={errors.paymentId?.message} />

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Type
          </AppText>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {TYPE_OPTIONS.map((option) => (
                  <SelectableChip
                    key={option.value}
                    label={option.label}
                    selected={field.value === option.value}
                    onPress={() => field.onChange(option.value)}
                  />
                ))}
              </View>
            )}
          />
          {errors.type ? (
            <AppText variant="caption" className="mt-2 text-danger-700 dark:text-danger-500">
              {errors.type.message}
            </AppText>
          ) : null}
        </View>

        <Controller
          control={control}
          name="amountNpr"
          render={({ field }) => (
            <InputField
              label="Amount (NPR)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.amountNpr?.message}
              keyboardType="number-pad"
              placeholder="0"
            />
          )}
        />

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
              placeholder="Why is this adjustment being made?"
            />
          )}
        />

        <Controller
          control={control}
          name="authorizationReference"
          render={({ field }) => (
            <InputField
              label="Authorization reference (required)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.authorizationReference?.message}
              placeholder="Approval ticket, memo, or reference number"
            />
          )}
        />

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button label="Record adjustment" onPress={onSubmit} loading={createAdjustment.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
