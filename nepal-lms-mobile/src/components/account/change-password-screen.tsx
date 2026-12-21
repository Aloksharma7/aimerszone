import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { changePassword } from '@/lib/data/account';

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
 * Change password (voluntary, from Profile) — DESIGN-SYSTEM.md §8.7. Copies
 * `(auth)/change-password-required.tsx`'s real, working `PUT
 * /account/password` mutation pattern exactly (per explicit project
 * instruction, rather than re-deriving it) — the only difference is this
 * flow doesn't gate a forced navigation: it just toasts and goes back.
 * API-CONTRACT.md notes the endpoint's side effect: every other
 * session/token for this user is revoked (this device stays signed in).
 *
 * Shared across every portal — see `edit-profile-screen.tsx`'s note on why
 * this lives here rather than under `(student)/`.
 */
export function ChangePasswordScreen() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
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
      showToast('Password updated. Other sessions were signed out.', 'success');
      router.back();
    } catch (error) {
      const normalized = error as NormalizedApiError;
      const fieldError = normalized.validation?.current_password?.[0];
      if (fieldError) {
        setError('currentPassword', { message: fieldError });
      } else {
        setFormError(normalized.message);
      }
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Change password" onBack={() => router.back()} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View className="px-5 py-6">
            <Controller
              control={control}
              name="currentPassword"
              render={({ field }) => (
                <InputField
                  label="Current password"
                  secureTextEntry
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.currentPassword?.message}
                  containerClassName="mb-4"
                />
              )}
            />
            <Controller
              control={control}
              name="newPassword"
              render={({ field }) => (
                <InputField
                  label="New password"
                  secureTextEntry
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.newPassword?.message}
                  containerClassName="mb-4"
                />
              )}
            />
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field }) => (
                <InputField
                  label="Confirm new password"
                  secureTextEntry
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.confirmPassword?.message}
                  containerClassName="mb-6"
                />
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
    </View>
  );
}
