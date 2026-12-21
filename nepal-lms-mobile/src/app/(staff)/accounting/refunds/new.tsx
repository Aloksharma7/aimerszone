import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { z } from 'zod';

import { PaymentPicker } from '@/components/accounting/payment-picker';
import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useCreateAccountingRefundMutation } from '@/hooks/use-accounting-ledger';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { AccountingPaymentQueueItem } from '@/types/lms';

const schema = z.object({
  paymentId: z.string().min(1, 'Select a payment'),
  amountNpr: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Whole rupees only')
    .refine((value) => Number(value) >= 1, 'Enter an amount of at least 1'),
  reason: z.string().trim().min(10, 'At least 10 characters').max(500, 'Keep this under 500 characters'),
  method: z.string().trim().max(40, 'Keep this under 40 characters').optional(),
  reference: z.string().trim().max(120, 'Keep this under 120 characters').optional(),
});

type FormValues = z.infer<typeof schema>;

/**
 * New Refund — `POST /accounting/refunds`
 * (`Accounting\LedgerController::storeRefund()`), `payments.refund`-gated.
 * Pick an approved payment via `PaymentPicker` -> amount -> reason ->
 * optional method/reference. Creates a `requested` refund — it still needs
 * a separate person to complete it (see `[refundId].tsx`), by design.
 */
export default function NewAccountingRefundScreen() {
  const router = useRouter();
  const createRefund = useCreateAccountingRefundMutation();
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
    defaultValues: { paymentId: '', amountNpr: '', reason: '', method: '', reference: '' },
  });

  function handleSelectPayment(payment: AccountingPaymentQueueItem) {
    setSelectedPayment(payment);
    setValue('paymentId', payment.id);
    // Refunding the full submitted amount is the common case — still fully
    // editable for a partial refund, mirroring the enroll flow's own
    // auto-fill-but-editable amount field.
    setValue('amountNpr', String(payment.submittedAmountNpr));
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await createRefund.mutateAsync({
        paymentId: values.paymentId,
        amountNpr: Number(values.amountNpr),
        reason: values.reason.trim(),
        method: values.method || undefined,
        reference: values.reference || undefined,
      });
      showToast(`Refund requested — status: ${result.status}.`, 'success');
      router.back();
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'refund_exceeds_payment') {
        // "This would refund more than was actually paid" — points at the
        // amount field, backend's own message shown verbatim.
        setError('amountNpr', { message: apiError.message });
        return;
      }
      if (apiError.code === 'payment_not_approved') {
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
      <DetailAppBar title="New refund" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <PaymentPicker value={selectedPayment} onChange={handleSelectPayment} error={errors.paymentId?.message} />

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
              placeholder="Why is this being refunded?"
            />
          )}
        />

        <Controller
          control={control}
          name="method"
          render={({ field }) => (
            <InputField
              label="Method (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.method?.message}
              placeholder="e.g. bank transfer, eSewa"
            />
          )}
        />

        <Controller
          control={control}
          name="reference"
          render={({ field }) => (
            <InputField
              label="Reference (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.reference?.message}
              placeholder="Transfer/transaction reference"
            />
          )}
        />

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button label="Request refund" onPress={onSubmit} loading={createRefund.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
