import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

import {
  ADMIN_BATCH_SERVER_FIELD_MAP,
  AdminBatchFormFields,
  adminBatchFormValuesToPayload,
  useAdminBatchForm,
} from '@/components/admin/admin-batch-form';
import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useCreateAdminBatchMutation } from '@/hooks/use-admin-batches';
import type { NormalizedApiError } from '@/lib/api/contracts';

/**
 * New batch — `POST /admin/batches` (`Admin\BatchController::store()`).
 * Mirrors `(admin)/courses/new.tsx`'s shape exactly (one form, one submit
 * button, server validation errors mapped back onto fields).
 */
export default function NewBatchScreen() {
  const router = useRouter();
  const form = useAdminBatchForm();
  const createBatch = useCreateAdminBatchMutation();
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createBatch.mutateAsync(adminBatchFormValuesToPayload(values));
      showToast('Batch created.', 'success');
      router.back();
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'validation_failed' && apiError.validation) {
        for (const [serverField, messages] of Object.entries(apiError.validation)) {
          const formField = ADMIN_BATCH_SERVER_FIELD_MAP[serverField];
          if (formField && messages[0]) form.setError(formField, { message: messages[0] });
        }
        return;
      }
      setFormError(apiError.message);
    }
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="New batch" onBack={() => router.back()} />
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <AdminBatchFormFields form={form} showCodeField />
        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Create batch" onPress={onSubmit} loading={createBatch.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
