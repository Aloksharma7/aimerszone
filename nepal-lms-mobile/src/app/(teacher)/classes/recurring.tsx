import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Switch, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useTeacherBatchesQuery } from '@/hooks/use-teacher-announcements';
import { useCreateTeacherRecurringClassesMutation } from '@/hooks/use-teacher-classes';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { DATE_INPUT_REGEX, isValidCalendarDate, TIME_INPUT_REGEX } from '@/lib/data/datetime-input';
import { formatDate } from '@/lib/data/format';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FREQUENCY_OPTIONS = ['Daily', 'Weekly'] as const;

const schema = z
  .object({
    batchId: z.string().min(1, 'Select a batch'),
    title: z.string().trim().min(3, 'At least 3 characters').max(180, 'Keep this under 180 characters'),
    instructions: z.string().trim().max(2000, 'Keep this under 2,000 characters').optional(),
    startDate: z.string().regex(DATE_INPUT_REGEX, 'Use YYYY-MM-DD').refine(isValidCalendarDate, 'Enter a real date'),
    endDate: z.string().regex(DATE_INPUT_REGEX, 'Use YYYY-MM-DD').refine(isValidCalendarDate, 'Enter a real date'),
    startTime: z.string().regex(TIME_INPUT_REGEX, 'Use 24-hour HH:mm'),
    durationMinutes: z
      .string()
      .regex(/^\d{1,3}$/, 'Enter minutes')
      .refine((value) => Number(value) >= 10 && Number(value) <= 600, 'Between 10 and 600 minutes'),
    frequency: z.enum(['Daily', 'Weekly']),
    days: z.array(z.number().min(0).max(6)),
    numberTheTopics: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.endDate < values.startDate) {
      ctx.addIssue({ code: 'custom', message: 'End date must be on or after the start date', path: ['endDate'] });
    }
    const start = new Date(values.startDate);
    const end = new Date(values.endDate);
    if ((end.getTime() - start.getTime()) / 86_400_000 > 180) {
      ctx.addIssue({ code: 'custom', message: 'Schedule at most six months at a time.', path: ['endDate'] });
    }
    if (values.frequency === 'Weekly' && values.days.length === 0) {
      ctx.addIssue({ code: 'custom', message: 'Choose at least one day of the week.', path: ['days'] });
    }
  });

type FormValues = z.infer<typeof schema>;

/**
 * Recurring classes — `POST /teacher/classes/recurring`
 * (`ClassSessionController::storeRecurring()`). Client-side mirrors the
 * server's own guards (max 6-month range, at least one day for `weekly`) for
 * immediate feedback; the server remains the source of truth and its own
 * `recurrence_range_too_long`/`no_days_selected`/`no_sessions_created` 422s
 * are shown verbatim if either check somehow disagrees.
 */
export default function RecurringClassesScreen() {
  const router = useRouter();
  const batches = useTeacherBatchesQuery();
  const createRecurring = useCreateTeacherRecurringClassesMutation();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      batchId: '',
      title: '',
      instructions: '',
      startDate: '',
      endDate: '',
      startTime: '',
      durationMinutes: '60',
      frequency: 'Weekly',
      days: [],
      numberTheTopics: true,
    },
  });

  const frequency = useWatch({ control, name: 'frequency' });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await createRecurring.mutateAsync({
        batchId: values.batchId,
        title: values.title.trim(),
        instructions: values.instructions?.trim() || undefined,
        startDate: values.startDate,
        endDate: values.endDate,
        startTime: values.startTime,
        durationMinutes: Number(values.durationMinutes),
        frequency: values.frequency === 'Daily' ? 'daily' : 'weekly',
        days: values.frequency === 'Weekly' ? values.days : undefined,
        numberTheTopics: values.numberTheTopics,
      });
      showToast(
        `${result.created} class${result.created === 1 ? '' : 'es'} scheduled, ${formatDate(result.firstAt)} to ${formatDate(result.lastAt)}`,
        'success',
      );
      router.back();
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'validation_failed' && apiError.validation) {
        const map: Record<string, keyof FormValues> = {
          batch_id: 'batchId',
          title: 'title',
          instructions: 'instructions',
          start_date: 'startDate',
          end_date: 'endDate',
          start_time: 'startTime',
          duration_minutes: 'durationMinutes',
          frequency: 'frequency',
          days: 'days',
        };
        for (const [serverField, messages] of Object.entries(apiError.validation)) {
          const formField = map[serverField];
          if (formField && messages[0]) setError(formField, { message: messages[0] });
        }
        return;
      }
      // `recurrence_range_too_long` / `no_days_selected` / `no_sessions_created` — surfaced verbatim.
      setFormError(apiError.message);
    }
  });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="Recurring classes" onBack={() => router.back()} />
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
              You have no assigned batches to schedule classes for.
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
              placeholder="e.g. Weekly lecture"
            />
          )}
        />

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Frequency
          </AppText>
          <Controller
            control={control}
            name="frequency"
            render={({ field }) => (
              <SegmentedControl options={[...FREQUENCY_OPTIONS]} value={field.value} onChange={field.onChange} />
            )}
          />
        </View>

        {frequency === 'Weekly' ? (
          <View>
            <AppText variant="label" className="mb-2 text-text-secondary">
              Days of the week
            </AppText>
            <Controller
              control={control}
              name="days"
              render={({ field }) => (
                <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                  {DAY_LABELS.map((label, index) => {
                    const selected = field.value.includes(index);
                    return (
                      <SelectableChip
                        key={label}
                        label={label}
                        selected={selected}
                        onPress={() =>
                          field.onChange(selected ? field.value.filter((day) => day !== index) : [...field.value, index])
                        }
                      />
                    );
                  })}
                </View>
              )}
            />
            {errors.days ? (
              <AppText variant="caption" className="mt-2 text-danger-700 dark:text-danger-500">
                {errors.days.message}
              </AppText>
            ) : null}
          </View>
        ) : null}

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Date range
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
                  placeholder="Start YYYY-MM-DD"
                />
              )}
            />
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
                  placeholder="End YYYY-MM-DD"
                />
              )}
            />
          </View>
        </View>

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Start time &amp; duration
          </AppText>
          <View className="flex-row" style={{ gap: 10 }}>
            <Controller
              control={control}
              name="startTime"
              render={({ field }) => (
                <InputField
                  containerClassName="flex-1"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.startTime?.message}
                  placeholder="HH:mm"
                />
              )}
            />
            <Controller
              control={control}
              name="durationMinutes"
              render={({ field }) => (
                <InputField
                  containerClassName="w-28"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.durationMinutes?.message}
                  keyboardType="number-pad"
                  placeholder="Minutes"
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

        <Controller
          control={control}
          name="numberTheTopics"
          render={({ field }) => (
            <View className="flex-row items-center justify-between rounded-md border border-border bg-surface px-4 py-3">
              <View className="flex-1 pr-3">
                <AppText variant="body-emphasis">Number the topics</AppText>
                <AppText variant="caption" className="mt-0.5 text-text-secondary">
                  Each class is titled &quot;Title — 1&quot;, &quot;Title — 2&quot;, and so on.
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
          label="Schedule classes"
          onPress={onSubmit}
          loading={createRecurring.isPending}
          disabled={Boolean(batches.data && batches.data.length === 0)}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
