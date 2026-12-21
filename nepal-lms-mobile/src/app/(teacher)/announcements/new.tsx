import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Switch, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useCreateTeacherAnnouncementMutation, useTeacherBatchesQuery } from '@/hooks/use-teacher-announcements';
import type { NormalizedApiError } from '@/lib/api/contracts';

const schema = z.object({
  title: z.string().trim().min(3, 'At least 3 characters').max(180, 'Keep this under 180 characters'),
  body: z.string().trim().min(10, 'At least 10 characters').max(20000, 'Keep this under 20,000 characters'),
  batchId: z.string().min(1, 'Select a batch'),
  pinned: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

/** Maps the server's snake_case validation field names back onto this form's fields, same convention as `(student)/support/new-ticket.tsx`. */
const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  title: 'title',
  body: 'body',
  batch_id: 'batchId',
  pinned: 'pinned',
};

/**
 * New announcement — `POST /teacher/announcements`
 * (`Teacher\AnnouncementController::store()`). A teacher may only address
 * a batch they teach, enforced both by only offering their own batches
 * here (`GET /teacher/batches`) and by the backend re-checking
 * `resolveBatch()` server-side regardless. Success invalidates the
 * announcements list and returns to it.
 */
export default function NewAnnouncementScreen() {
  const router = useRouter();
  const batches = useTeacherBatchesQuery();
  const createAnnouncement = useCreateTeacherAnnouncementMutation();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', body: '', batchId: '', pinned: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createAnnouncement.mutateAsync({
        batchId: values.batchId,
        title: values.title.trim(),
        body: values.body.trim(),
        pinned: values.pinned,
      });
      showToast('Announcement published', 'success');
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
      setFormError(apiError.message);
    }
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="New announcement" onBack={() => router.back()} />
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Batch
          </AppText>
          {batches.isPending ? (
            <ActivityIndicator color={COLORS.accent[600]} style={{ alignSelf: 'flex-start' }} />
          ) : batches.isError ? (
            <AppText variant="body" className="text-danger-700 dark:text-danger-500">
              {batches.error.message}
            </AppText>
          ) : batches.data.length === 0 ? (
            <AppText variant="body" className="text-text-secondary">
              You have no assigned batches to post an announcement to.
            </AppText>
          ) : (
            <Controller
              control={control}
              name="batchId"
              render={({ field }) => (
                <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                  {batches.data.map((batch) => (
                    <SelectableChip
                      key={batch.id}
                      label={`${batch.batchTitle} · ${batch.courseTitle}`}
                      selected={field.value === batch.id}
                      onPress={() => field.onChange(batch.id)}
                    />
                  ))}
                </View>
              )}
            />
          )}
          {errors.batchId ? (
            <AppText variant="caption" className="mt-2 text-danger-700 dark:text-danger-500">
              {errors.batchId.message}
            </AppText>
          ) : null}
        </View>

        <Controller
          control={control}
          name="title"
          render={({ field }) => (
            <InputField
              label="Title"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.title?.message}
              maxLength={180}
              placeholder="What's this announcement about?"
            />
          )}
        />

        <Controller
          control={control}
          name="body"
          render={({ field }) => (
            <InputField
              label="Message"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.body?.message}
              multiline
              maxLength={20000}
              placeholder="Write the announcement your students will see"
            />
          )}
        />

        <Controller
          control={control}
          name="pinned"
          render={({ field }) => (
            <View className="flex-row items-center justify-between rounded-md border border-border bg-surface px-4 py-3">
              <View className="flex-1 pr-3">
                <AppText variant="body-emphasis">Pin to top</AppText>
                <AppText variant="caption" className="mt-0.5 text-text-secondary">
                  Pinned announcements stay above others for your students.
                </AppText>
              </View>
              <Switch
                value={field.value}
                onValueChange={field.onChange}
                trackColor={{ true: COLORS.accent[600], false: COLORS.light.borderStrong }}
              />
            </View>
          )}
        />

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button
          label="Publish"
          onPress={onSubmit}
          loading={createAnnouncement.isPending}
          disabled={Boolean(batches.data && batches.data.length === 0)}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
