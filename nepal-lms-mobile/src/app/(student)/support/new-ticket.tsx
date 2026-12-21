import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useCreateSupportTicketMutation, useSupportOverviewQuery } from '@/hooks/use-support';
import type { NormalizedApiError } from '@/lib/api/contracts';

/**
 * The same 6 issue-type categories the web app's student support form uses
 * (`nepal-lms-frontend/src/components/support/support-forms.tsx`) — the
 * design doc calls out "the existing 6 categories" without enumerating
 * values, and there's no server-side enum documented in API-CONTRACT.md
 * beyond "max 40 chars," so these wire values are sourced from the real
 * working web form rather than invented.
 */
const CATEGORIES: { value: string; label: string }[] = [
  { value: 'course_access', label: 'Course access' },
  { value: 'payment', label: 'Payment' },
  { value: 'account', label: 'Account' },
  { value: 'class_recording', label: 'Class or recording' },
  { value: 'test', label: 'Test' },
  { value: 'other', label: 'Other' },
];

const schema = z.object({
  subject: z.string().trim().min(1, 'Enter a subject').max(180, 'Keep this under 180 characters'),
  message: z.string().trim().min(10, 'Enter at least 10 characters').max(4000, 'Keep this under 4000 characters'),
  category: z.string().optional(),
  enrollmentId: z.string().nullable(),
});

type FormValues = z.infer<typeof schema>;

/** Maps the server's snake_case validation field names (API-CONTRACT.md's `422 validation_failed` shape) back onto this form's fields. */
const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  subject: 'subject',
  message: 'message',
  category: 'category',
  enrollment_id: 'enrollmentId',
};

/**
 * New ticket — DESIGN-SYSTEM.md §8.8. `POST /student/support-tickets`. No
 * ticket-thread screen exists to navigate into afterwards (confirmed
 * backend permission gap, see API-CONTRACT.md) — success just toasts and
 * returns to the Support list, which now shows the new ticket via the
 * invalidated overview query.
 */
export default function NewTicketScreen() {
  const router = useRouter();
  const { enrollmentId: prefilledEnrollmentId } = useLocalSearchParams<{ enrollmentId?: string }>();
  const support = useSupportOverviewQuery();
  const createTicket = useCreateSupportTicketMutation();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      subject: '',
      message: '',
      category: undefined,
      enrollmentId: prefilledEnrollmentId ?? null,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createTicket.mutateAsync({
        subject: values.subject.trim(),
        message: values.message.trim(),
        category: values.category,
        enrollmentId: values.enrollmentId,
      });
      showToast('Ticket submitted', 'success');
      router.back();
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'validation_failed' && apiError.validation) {
        for (const [serverField, messages] of Object.entries(apiError.validation)) {
          const formField = SERVER_FIELD_MAP[serverField];
          if (formField && messages[0]) setError(formField, { message: messages[0] });
        }
        return;
      }
      // `409 support_tickets_disabled` already names the phone/WhatsApp
      // fallback in its own message — shown verbatim here, not replaced
      // with a generic string, per API-CONTRACT.md.
      setFormError(apiError.message);
    }
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="New ticket" onBack={() => router.back()} />
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Issue type
          </AppText>
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {CATEGORIES.map((category) => (
                  <SelectableChip
                    key={category.value}
                    label={category.label}
                    selected={field.value === category.value}
                    onPress={() => field.onChange(field.value === category.value ? undefined : category.value)}
                  />
                ))}
              </View>
            )}
          />
        </View>

        {support.data && support.data.courses.length > 0 ? (
          <View>
            <AppText variant="label" className="mb-2 text-text-secondary">
              Related course
            </AppText>
            <Controller
              control={control}
              name="enrollmentId"
              render={({ field }) => (
                <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                  <SelectableChip
                    label="Not course-specific"
                    selected={!field.value}
                    onPress={() => field.onChange(null)}
                  />
                  {support.data.courses.map((course) => (
                    <SelectableChip
                      key={course.id}
                      label={course.title}
                      selected={field.value === course.id}
                      onPress={() => field.onChange(course.id)}
                    />
                  ))}
                </View>
              )}
            />
          </View>
        ) : null}

        <Controller
          control={control}
          name="subject"
          render={({ field }) => (
            <InputField
              label="Subject"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.subject?.message}
              maxLength={180}
              placeholder="Briefly describe the problem"
            />
          )}
        />

        <Controller
          control={control}
          name="message"
          render={({ field }) => (
            <InputField
              label="Message"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.message?.message}
              multiline
              maxLength={4000}
              placeholder="Include the date, class or payment reference when relevant"
            />
          )}
        />

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button label="Submit" onPress={onSubmit} loading={createTicket.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
