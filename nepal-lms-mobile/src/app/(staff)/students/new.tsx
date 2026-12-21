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
import { useCreateStaffStudentMutation } from '@/hooks/use-staff-students';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { StaffStudentCreateResult } from '@/types/lms';

const schema = z.object({
  name: z.string().trim().min(3, 'At least 3 characters').max(120, 'Keep this under 120 characters'),
  mobile: z
    .string()
    .trim()
    .min(7, 'Enter a valid mobile number')
    .max(20, 'Keep this under 20 characters')
    .regex(/^\+?[0-9\s-]+$/, 'Digits only (spaces, - and a leading + are okay)'),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email')]),
  preferredLanguage: z.enum(['en', 'ne']),
  passwordSetupMethod: z.enum(['link', 'temporary']),
  inquiry: z.string().trim().max(255, 'Keep this under 255 characters').optional(),
  internalNote: z.string().trim().max(1000, 'Keep this under 1,000 characters').optional(),
});

type FormValues = z.infer<typeof schema>;

/** Maps the backend's snake_case validation field names back onto this form's fields. */
const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  name: 'name',
  mobile: 'mobile',
  email: 'email',
  preferred_language: 'preferredLanguage',
  password_setup_method: 'passwordSetupMethod',
  inquiry: 'inquiry',
  internal_note: 'internalNote',
};

function SuccessCard({ result, onDone }: { result: StaffStudentCreateResult; onDone: () => void }) {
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
        <AppText variant="overline">Student created</AppText>
        <AppText variant="heading-sm" className="mt-1">
          {result.studentCode ?? 'Account ready'}
        </AppText>

        {result.temporaryPassword ? (
          <>
            <AppText variant="body" className="mt-4 text-text-secondary">
              One-time temporary password — read this to the student now. It cannot be shown again once you leave this screen.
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
            A password-setup link was emailed to the student.
          </AppText>
        )}
      </Card>
      <Button label="Done" onPress={onDone} />
    </View>
  );
}

/**
 * New student — `POST /staff/students` (`Staff\StudentController::store()`).
 * `password_setup_method: temporary` returns a one-time password the
 * backend never stores or re-serves; `SuccessCard` above is the only place
 * it's ever shown, so the form hands off to it instead of just toasting and
 * going back like every other create-flow in this app.
 */
export default function NewStaffStudentScreen() {
  const router = useRouter();
  const createStudent = useCreateStaffStudentMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<StaffStudentCreateResult | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      mobile: '',
      email: '',
      preferredLanguage: 'en',
      passwordSetupMethod: 'link',
      inquiry: '',
      internalNote: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const created = await createStudent.mutateAsync({
        name: values.name,
        mobile: values.mobile,
        email: values.email || undefined,
        preferredLanguage: values.preferredLanguage,
        passwordSetupMethod: values.passwordSetupMethod,
        inquiry: values.inquiry,
        internalNote: values.internalNote,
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
      setFormError(apiError.message);
    }
  });

  if (result) {
    return (
      <View className="flex-1 bg-background">
        <DetailAppBar title="Student created" />
        <SuccessCard
          result={result}
          onDone={() => {
            const studentId = result.id;
            router.replace(`/(staff)/students/${studentId}` as never);
          }}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="New student" onBack={() => router.back()} />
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
          name="mobile"
          render={({ field }) => (
            <InputField
              label="Mobile"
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

        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <InputField
              label="Email (optional)"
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

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Preferred language
          </AppText>
          <Controller
            control={control}
            name="preferredLanguage"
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
            Either way, the student is required to choose their own password at first sign-in.
          </AppText>
        </View>

        <Controller
          control={control}
          name="inquiry"
          render={({ field }) => (
            <InputField
              label="What are they interested in? (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.inquiry?.message}
              maxLength={255}
              placeholder="e.g. Spoken English batch"
            />
          )}
        />

        <Controller
          control={control}
          name="internalNote"
          render={({ field }) => (
            <InputField
              label="Internal note (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.internalNote?.message}
              multiline
              maxLength={1000}
              placeholder="Not visible to the student"
            />
          )}
        />

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button label="Create student" onPress={onSubmit} loading={createStudent.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
