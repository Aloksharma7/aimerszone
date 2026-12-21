import { zodResolver } from '@hookform/resolvers/zod';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useCreateAdminUserMutation } from '@/hooks/use-admin-users';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { useSessionStore } from '@/lib/auth/session-store';
import type { AdminUserCreateResult } from '@/types/lms';

const ROLE_OPTIONS = [
  { value: 'student', label: 'Student' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admin' },
  { value: 'super_admin', label: 'Super Admin' },
] as const;

const schema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(120, 'Keep this under 120 characters'),
  email: z.string().trim().email('Enter a valid email').max(190, 'Keep this under 190 characters'),
  mobile: z.union([
    z.literal(''),
    z
      .string()
      .trim()
      .min(7, 'Enter a valid mobile number')
      .max(20, 'Keep this under 20 characters')
      .regex(/^\+?[0-9\s-]+$/, 'Digits only (spaces, - and a leading + are okay)'),
  ]),
  primaryRole: z.enum(['student', 'teacher', 'staff', 'admin', 'super_admin']),
  staffCode: z.string().trim().max(32, 'Keep this under 32 characters').optional(),
  language: z.enum(['en', 'ne']),
  passwordSetupMethod: z.enum(['link', 'temporary']),
});

type FormValues = z.infer<typeof schema>;

/** Maps the backend's snake_case validation field names back onto this form's fields. */
const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  name: 'name',
  email: 'email',
  mobile: 'mobile',
  primary_role: 'primaryRole',
  staff_code: 'staffCode',
  language: 'language',
  password_setup_method: 'passwordSetupMethod',
};

function SuccessCard({ result, onDone }: { result: AdminUserCreateResult; onDone: () => void }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!result.temporaryPassword) return;
    await Clipboard.setStringAsync(result.temporaryPassword);
    setCopied(true);
    showToast('Temporary password copied.', 'success');
  }

  return (
    <View className="flex-1 px-5 pt-6" style={{ gap: 16 }}>
      <Card variant="hero">
        <AppText variant="overline">Account created</AppText>
        <AppText variant="heading-sm" className="mt-1">
          {result.staffCode ?? 'Account ready'}
        </AppText>

        {result.temporaryPassword ? (
          <>
            <AppText variant="body" className="mt-4 text-text-secondary">
              One-time temporary password — hand this over now. It cannot be shown again once you leave this screen.
            </AppText>
            <View className="mt-3 flex-row items-center justify-between rounded-md border border-border-strong bg-surface-sunken px-4 py-3">
              <AppText variant="heading-sm" numeric selectable>
                {result.temporaryPassword}
              </AppText>
              <Button label={copied ? 'Copied' : 'Copy'} onPress={handleCopy} variant="secondary" fullWidth={false} />
            </View>
          </>
        ) : (
          <AppText variant="body" className="mt-4 text-text-secondary">
            A password-setup link was emailed to the account.
          </AppText>
        )}
      </Card>
      <Button label="Done" onPress={onDone} />
    </View>
  );
}

/**
 * New user — `POST /admin/users` (`Admin\UserController::store()`). Mirrors
 * the Staff portal's "New student" form (`(staff)/students/new.tsx`)
 * exactly, plus the role picker Admin's broader scope needs. A non-Super-
 * Admin choosing Admin/Super Admin here still reaches the backend (the
 * server is the actual authority — `403 admin_role_assignment_blocked`,
 * surfaced verbatim below), but those two chips are disabled ahead of time
 * for a Super-Admin-only actor's own account so the common case never
 * round-trips just to fail.
 */
export default function NewAdminUserScreen() {
  const router = useRouter();
  const roles = useSessionStore((state) => state.roles);
  const isSuperAdmin = roles.map((role) => role.toLowerCase()).includes('super_admin');
  const createUser = useCreateAdminUserMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<AdminUserCreateResult | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      mobile: '',
      primaryRole: 'student',
      staffCode: '',
      language: 'en',
      passwordSetupMethod: 'link',
    },
  });

  const primaryRole = watch('primaryRole');

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const created = await createUser.mutateAsync({
        name: values.name,
        email: values.email,
        mobile: values.mobile || undefined,
        primaryRole: values.primaryRole,
        staffCode: values.staffCode || undefined,
        language: values.language,
        passwordSetupMethod: values.passwordSetupMethod,
      });
      setResult(created);
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'validation_failed' && apiError.validation) {
        for (const [serverField, messages] of Object.entries(apiError.validation)) {
          const formField = SERVER_FIELD_MAP[serverField];
          if (formField && messages[0]) setError(formField, { message: messages[0] });
        }
        return;
      }
      // `admin_role_assignment_blocked` (403) and any other named error —
      // surfaced verbatim, never paraphrased.
      setFormError(apiError.message);
    }
  });

  if (result) {
    return (
      <View className="flex-1 bg-background">
        <DetailAppBar title="Account created" />
        <SuccessCard result={result} onDone={() => router.replace(`/(admin)/users/${result.id}` as never)} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="New user" onBack={() => router.back()} />
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, gap: 20 }} keyboardShouldPersistTaps="handled">
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <InputField
              label="Full name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.name?.message}
              maxLength={120}
              placeholder="e.g. Sita Sharma"
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <InputField
              label="Email"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.email?.message}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="name@example.com"
            />
          )}
        />

        <Controller
          control={control}
          name="mobile"
          render={({ field }) => (
            <InputField
              label="Mobile (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.mobile?.message}
              keyboardType="phone-pad"
              maxLength={20}
              placeholder="98XXXXXXXX"
            />
          )}
        />

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Role
          </AppText>
          <Controller
            control={control}
            name="primaryRole"
            render={({ field }) => (
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {ROLE_OPTIONS.map((role) => {
                  const adminTier = role.value === 'admin' || role.value === 'super_admin';
                  const disabled = adminTier && !isSuperAdmin;
                  return (
                    <SelectableChip
                      key={role.value}
                      label={role.label}
                      selected={field.value === role.value}
                      onPress={disabled ? undefined : () => field.onChange(role.value)}
                      className={disabled ? 'opacity-40' : ''}
                    />
                  );
                })}
              </View>
            )}
          />
          {!isSuperAdmin ? (
            <AppText variant="caption" className="mt-2 text-text-secondary">
              Only a Super Admin can grant an Admin or Super Admin role.
            </AppText>
          ) : null}
        </View>

        {primaryRole !== 'student' ? (
          <Controller
            control={control}
            name="staffCode"
            render={({ field }) => (
              <InputField
                label="Staff code (optional)"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.staffCode?.message}
                autoCapitalize="characters"
                maxLength={32}
                placeholder="Auto-generated if left blank"
              />
            )}
          />
        ) : null}

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Preferred language
          </AppText>
          <Controller
            control={control}
            name="language"
            render={({ field }) => (
              <View className="flex-row" style={{ gap: 8 }}>
                <SelectableChip label="English" selected={field.value === 'en'} onPress={() => field.onChange('en')} />
                <SelectableChip label="नेपाली" selected={field.value === 'ne'} onPress={() => field.onChange('ne')} />
              </View>
            )}
          />
        </View>

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Password setup
          </AppText>
          <Controller
            control={control}
            name="passwordSetupMethod"
            render={({ field }) => (
              <View style={{ gap: 8 }}>
                <SelectableChip label="Email a reset link" selected={field.value === 'link'} onPress={() => field.onChange('link')} />
                <SelectableChip
                  label="Show a temporary password now"
                  selected={field.value === 'temporary'}
                  onPress={() => field.onChange('temporary')}
                />
              </View>
            )}
          />
          <AppText variant="caption" className="mt-2 text-text-secondary">
            Either way, the account is required to choose its own password at first sign-in.
          </AppText>
        </View>

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button label="Create account" onPress={onSubmit} loading={createUser.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
