import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { AuthHero } from '@/components/account/auth-hero';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { requestPasswordReset } from '@/lib/auth/api';

const schema = z.object({ identifier: z.string().min(1, 'Enter your email, mobile, or student code') });
type FormValues = z.infer<typeof schema>;

/**
 * DESIGN-SYSTEM.md §5.1 lists this alongside login/register as one of the
 * three auth screens that get the full-logo `AuthHero` brand moment — it
 * previously used a one-off `DetailAppBar` instead and skipped the logo
 * entirely, which both broke that brand rule and made this screen look like
 * a different app section from its two siblings. Now matches their exact
 * shape (centered `AuthHero` + form + a text link back), just with
 * different copy and a "Back to sign in" link instead of "Create account".
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { identifier: '' } });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    setFormError(null);
    try {
      // Same message is always returned whether or not the address
      // matched, by design (API-CONTRACT.md) — never branch UI on it.
      const response = await requestPasswordReset(values.identifier);
      setSent(response.message);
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
          <AuthHero title="Reset your password" subtitle="Enter your account details and we'll send you a reset link." />

          {sent ? (
            <AppText variant="body" className="text-center">
              {sent}
            </AppText>
          ) : (
            <>
              <Controller
                control={control}
                name="identifier"
                render={({ field }) => (
                  <InputField
                    label="Email, mobile, or student code"
                    autoCapitalize="none"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.identifier?.message}
                    containerClassName="mb-2"
                  />
                )}
              />
              {formError ? (
                <AppText variant="caption" className="mb-4 text-danger-700 dark:text-danger-500">
                  {formError}
                </AppText>
              ) : null}
              <Button label="Send reset link" onPress={onSubmit} loading={submitting} className="mt-4" />
            </>
          )}

          <View className="mt-6 flex-row justify-center">
            <AppText variant="body" className="text-text-secondary">
              Remembered it?{' '}
            </AppText>
            <Pressable onPress={() => router.back()}>
              <AppText variant="body-emphasis" className="text-accent-600">
                Back to sign in
              </AppText>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
