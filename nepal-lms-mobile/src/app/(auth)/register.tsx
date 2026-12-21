import { Feather } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { AuthHero } from '@/components/account/auth-hero';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { registerStudent } from '@/lib/auth/api';
import { useSessionStore } from '@/lib/auth/session-store';

const schema = z
  .object({
    name: z.string().min(2, 'Enter your full name'),
    mobile: z.string().min(6, 'Enter a valid mobile number'),
    email: z.string().email('Enter a valid email').optional().or(z.literal('')),
    password: z.string().min(8, 'At least 8 characters'),
    passwordConfirmation: z.string(),
    termsAccepted: z.literal(true, 'You must accept the terms to continue'),
    recordingPolicyAcknowledged: z.boolean(),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    message: 'Passwords do not match',
    path: ['passwordConfirmation'],
  });

type FormValues = z.infer<typeof schema>;

function Checkbox({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) {
  return (
    <Pressable onPress={onToggle} className="mb-3 flex-row items-start">
      <View
        className={`mr-3 mt-0.5 h-5 w-5 items-center justify-center rounded-xs border-[1.5px] ${
          checked ? 'border-accent-600 bg-accent-600' : 'border-border-strong bg-surface'
        }`}
      >
        {checked ? <Feather name="check" size={13} color="#FFFFFF" /> : null}
      </View>
      <AppText variant="caption" className="flex-1 text-text-secondary">
        {label}
      </AppText>
    </Pressable>
  );
}

export default function RegisterScreen() {
  const router = useRouter();
  const applySignIn = useSessionStore((state) => state.applySignIn);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      mobile: '',
      email: '',
      password: '',
      passwordConfirmation: '',
      termsAccepted: false as unknown as true,
      recordingPolicyAcknowledged: false,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setSubmitting(true);
    try {
      const response = await registerStudent({
        name: values.name,
        mobile: values.mobile,
        email: values.email || null,
        password: values.password,
        password_confirmation: values.passwordConfirmation,
        preferred_language: 'en',
        terms_accepted: true,
        recording_policy_acknowledged: values.recordingPolicyAcknowledged,
      });
      const { token, ...sessionInfo } = response.data;
      if (!token) {
        setFormError(sessionInfo.message ?? 'Account created — please sign in.');
        router.replace('/(auth)/login');
        return;
      }
      await applySignIn(token, sessionInfo);
    } catch (error) {
      setFormError((error as NormalizedApiError).message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View className="px-5 py-10">
          <AuthHero title="Create your account" subtitle="Join Aimers Zone to start learning." />

          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <InputField label="Full name" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.name?.message} containerClassName="mb-4" />
            )}
          />
          <Controller
            control={control}
            name="mobile"
            render={({ field }) => (
              <InputField
                label="Mobile number"
                keyboardType="phone-pad"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.mobile?.message}
                containerClassName="mb-4"
              />
            )}
          />
          <Controller
            control={control}
            name="email"
            render={({ field }) => (
              <InputField
                label="Email (optional)"
                autoCapitalize="none"
                keyboardType="email-address"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.email?.message}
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
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.password?.message}
                containerClassName="mb-4"
              />
            )}
          />
          <Controller
            control={control}
            name="passwordConfirmation"
            render={({ field }) => (
              <InputField
                label="Confirm password"
                secureTextEntry
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.passwordConfirmation?.message}
                containerClassName="mb-5"
              />
            )}
          />

          <Controller
            control={control}
            name="termsAccepted"
            render={({ field }) => (
              <Checkbox checked={field.value === true} onToggle={() => field.onChange(!field.value)} label="I accept the Terms of Service and Privacy Policy." />
            )}
          />
          {errors.termsAccepted ? (
            <AppText variant="caption" className="-mt-2 mb-2 text-danger-700 dark:text-danger-500">
              {errors.termsAccepted.message}
            </AppText>
          ) : null}
          <Controller
            control={control}
            name="recordingPolicyAcknowledged"
            render={({ field }) => (
              <Checkbox
                checked={field.value}
                onToggle={() => field.onChange(!field.value)}
                label="I understand live classes may be recorded for my own review."
              />
            )}
          />

          {formError ? (
            <AppText variant="caption" className="mb-4 mt-2 text-danger-700 dark:text-danger-500">
              {formError}
            </AppText>
          ) : null}

          <Button label="Create account" onPress={onSubmit} loading={submitting} className="mt-2" />

          <View className="mt-6 flex-row justify-center">
            <AppText variant="body" className="text-text-secondary">
              Already have an account?{' '}
            </AppText>
            <Link href="/(auth)/login" asChild>
              <Pressable>
                <AppText variant="body-emphasis" className="text-accent-600">
                  Sign in
                </AppText>
              </Pressable>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
