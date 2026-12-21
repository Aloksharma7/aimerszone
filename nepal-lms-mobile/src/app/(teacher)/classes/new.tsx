import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useTeacherBatchesQuery } from '@/hooks/use-teacher-announcements';
import { useCreateTeacherClassMutation } from '@/hooks/use-teacher-classes';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { combineDateTimeToIso, DATE_INPUT_REGEX, isValidCalendarDate, TIME_INPUT_REGEX } from '@/lib/data/datetime-input';

const schema = z
  .object({
    batchId: z.string().min(1, 'Select a batch'),
    title: z.string().trim().min(3, 'At least 3 characters').max(180, 'Keep this under 180 characters'),
    startDate: z.string().regex(DATE_INPUT_REGEX, 'Use YYYY-MM-DD').refine(isValidCalendarDate, 'Enter a real date'),
    startTime: z.string().regex(TIME_INPUT_REGEX, 'Use 24-hour HH:mm'),
    endDate: z.string().regex(DATE_INPUT_REGEX, 'Use YYYY-MM-DD').refine(isValidCalendarDate, 'Enter a real date'),
    endTime: z.string().regex(TIME_INPUT_REGEX, 'Use 24-hour HH:mm'),
    instructions: z.string().trim().max(2000, 'Keep this under 2,000 characters').optional(),
  })
  .refine(
    (values) => combineDateTimeToIso(values.endDate, values.endTime) > combineDateTimeToIso(values.startDate, values.startTime),
    { message: 'End must be after start', path: ['endTime'] },
  );

type FormValues = z.infer<typeof schema>;

/** Maps the server's snake_case validation field names back onto this form's fields. */
const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  batch_id: 'batchId',
  title: 'title',
  starts_at: 'startTime',
  ends_at: 'endTime',
  instructions: 'instructions',
};

/**
 * New single class — `POST /teacher/classes` (`ClassSessionController::store()`).
 * No date/time picker package is installed, so start/end are entered as
 * separate `YYYY-MM-DD` + `HH:mm` fields (see `lib/data/datetime-input.ts`)
 * combined into the ISO strings the backend expects.
 */
export default function NewClassScreen() {
  const router = useRouter();
  const batches = useTeacherBatchesQuery();
  const createClass = useCreateTeacherClassMutation();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { batchId: '', title: '', startDate: '', startTime: '', endDate: '', endTime: '', instructions: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await createClass.mutateAsync({
        batchId: values.batchId,
        title: values.title.trim(),
        startsAt: combineDateTimeToIso(values.startDate, values.startTime),
        endsAt: combineDateTimeToIso(values.endDate, values.endTime),
        instructions: values.instructions?.trim() || undefined,
      });
      showToast('Class scheduled', 'success');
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
      <DetailAppBar title="New class" onBack={() => router.back()} />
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
              You have no assigned batches to schedule a class for.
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
              placeholder="e.g. Chapter 4 — Loops"
            />
          )}
        />

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Starts
          </AppText>
          <View className="flex-row" style={{ gap: 10 }}>
            <Controller
              control={control}
              name="startDate"
              render={({ field }) => (
                <InputField
                  containerClassName="flex-1"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.startDate?.message}
                  placeholder="YYYY-MM-DD"
                />
              )}
            />
            <Controller
              control={control}
              name="startTime"
              render={({ field }) => (
                <InputField
                  containerClassName="w-24"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.startTime?.message}
                  placeholder="HH:mm"
                />
              )}
            />
          </View>
        </View>

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Ends
          </AppText>
          <View className="flex-row" style={{ gap: 10 }}>
            <Controller
              control={control}
              name="endDate"
              render={({ field }) => (
                <InputField
                  containerClassName="flex-1"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.endDate?.message}
                  placeholder="YYYY-MM-DD"
                />
              )}
            />
            <Controller
              control={control}
              name="endTime"
              render={({ field }) => (
                <InputField
                  containerClassName="w-24"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.endTime?.message}
                  placeholder="HH:mm"
                />
              )}
            />
          </View>
        </View>

        <Controller
          control={control}
          name="instructions"
          render={({ field }) => (
            <InputField
              label="Instructions (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.instructions?.message}
              multiline
              maxLength={2000}
              placeholder="Anything students should prepare or know beforehand"
            />
          )}
        />

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button
          label="Schedule class"
          onPress={onSubmit}
          loading={createClass.isPending}
          disabled={Boolean(batches.data && batches.data.length === 0)}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
