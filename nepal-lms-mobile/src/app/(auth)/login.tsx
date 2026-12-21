import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { AuthHero } from '@/components/account/auth-hero';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { loginWithPassword } from '@/lib/auth/api';
import { useSessionStore } from '@/lib/auth/session-store';

const schema = z.object({
  identifier: z.string().min(1, 'Enter your email or mobile number'),
  password: z.string().min(1, 'Enter your password'),
});

type FormValues = z.infer<typeof schema>;

export default function LoginScreen() {
  const applySignIn = useSessionStore((state) => state.applySignIn);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setSubmitting(true);
    try {
      const response = await loginWithPassword(values.identifier, values.password);
      const { token, ...sessionInfo } = response.data;
      if (!token) {
        // token:null branch — the account requires 2FA the mobile app
        // cannot complete (API-CONTRACT.md's documented, unchanged
        // limitation). `message` is always populated on this branch.
        setFormError(sessionInfo.message ?? 'This account requires additional verification the app cannot complete yet.');
        return;
      }
      await applySignIn(token, sessionInfo);
      // (auth)/_layout.tsx's redirect effect takes over from here — it
      // reacts to the store's new status (authenticated or requires-action).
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
          <AuthHero title="Welcome back" subtitle="Sign in to continue your courses." />

          <Controller
            control={control}
            name="identifier"
            render={({ field }) => (
              <InputField
                label="Email or mobile"
                autoCapitalize="none"
                autoComplete="username"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.identifier?.message}
                containerClassName="mb-4"
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <InputField
                label="Password"
                secureTextEntry
                autoComplete="current-password"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.password?.message}
                containerClassName="mb-2"
              />
            )}
          />

          <Link href="/(auth)/forgot-password" asChild>
            <Pressable className="mb-6 self-end">
              <AppText variant="label" className="text-accent-600">
                Forgot password?
              </AppText>
            </Pressable>
          </Link>

          {formError ? (
            <AppText variant="caption" className="mb-4 text-danger-700 dark:text-danger-500">
              {formError}
            </AppText>
          ) : null}

          <Button label="Sign in" onPress={onSubmit} loading={submitting} />

          <View className="mt-6 flex-row justify-center">
            <AppText variant="body" className="text-text-secondary">
              New here?{' '}
            </AppText>
            <Link href="/(auth)/register" asChild>
              <Pressable>
                <AppText variant="body-emphasis" className="text-accent-600">
                  Create an account
                </AppText>
              </Pressable>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
