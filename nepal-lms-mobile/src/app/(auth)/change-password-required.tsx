import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { fetchCurrentUser } from '@/lib/auth/api';
import { changePassword } from '@/lib/data/account';
import { useSessionStore } from '@/lib/auth/session-store';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(8, 'At least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

/**
 * Fixes API-CONTRACT.md's "Known gap #2" — `required_action:
 * "change_password"` on a successful login was previously unhandled. This
 * screen is reached only when the session store's `requiredAction` is
 * `change_password` (see `(auth)/_layout.tsx`'s redirect effect and
 * `use-require-portal-role.tsx`'s equivalent for already-authenticated
 * portals). Once the change succeeds, `/auth/me` is re-fetched so the
 * store's `requiredAction` clears and the layout's own redirect effect
 * takes the user to their real portal home — no manual navigation here.
 */
export default function ChangePasswordRequiredScreen() {
  const applySessionInfo = useSessionStore((state) => state.applySessionInfo);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    setFormError(null);
    try {
      await changePassword(values.currentPassword, values.newPassword, values.confirmPassword);
      const response = await fetchCurrentUser();
      applySessionInfo(response.data);
    } catch (error) {
      setFormError((error as NormalizedApiError).message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
      <View className="px-5 py-10">
        <AppText variant="heading-lg" className="mb-2">
          Update your password
        </AppText>
        <AppText variant="body" className="mb-6 text-text-secondary">
          For your account&apos;s security, please set a new password before continuing.
        </AppText>

        <Controller
          control={control}
          name="currentPassword"
          render={({ field }) => (
            <InputField label="Current password" secureTextEntry value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.currentPassword?.message} containerClassName="mb-4" />
          )}
        />
        <Controller
          control={control}
          name="newPassword"
          render={({ field }) => (
            <InputField label="New password" secureTextEntry value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.newPassword?.message} containerClassName="mb-4" />
          )}
        />
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field }) => (
            <InputField label="Confirm new password" secureTextEntry value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.confirmPassword?.message} containerClassName="mb-6" />
          )}
        />

        {formError ? (
          <AppText variant="caption" className="mb-4 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button label="Update password" onPress={onSubmit} loading={submitting} />
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
