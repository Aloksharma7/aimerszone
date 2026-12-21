import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Linking, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { LiveBadge } from '@/components/ui/live-badge';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useStartTeacherClassMutation } from '@/hooks/use-teacher-dashboard';
import {
  useCancelTeacherClassMutation,
  usePublishTeacherClassFallbackMutation,
  useRescheduleTeacherClassMutation,
  useTeacherClassQuery,
} from '@/hooks/use-teacher-classes';
import { resolveAssetUrl } from '@/lib/api/assets';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { combineDateTimeToIso, DATE_INPUT_REGEX, isValidCalendarDate, TIME_INPUT_REGEX } from '@/lib/data/datetime-input';
import { formatDate, formatTime } from '@/lib/data/format';

/** `ClassSessionStatus` -> a status pill, mirroring `(teacher)/index.tsx`'s `SessionStatusExtra`. */
function statusPill(status: string) {
  if (status === 'cancelled') return <StatusPill label="Cancelled" tone="danger" />;
  if (status === 'rescheduled') return <StatusPill label="Rescheduled" tone="warning" />;
  if (status === 'completed') return <StatusPill label="Completed" tone="info" />;
  if (status === 'scheduled') return <StatusPill label="Scheduled" tone="info" />;
  return null;
}

const cancelSchema = z.object({ reason: z.string().trim().min(5, 'At least 5 characters').max(500, 'Keep this under 500 characters') });
type CancelFormValues = z.infer<typeof cancelSchema>;

function CancelSheet({ visible, onClose, sessionId }: { visible: boolean; onClose: () => void; sessionId: string }) {
  const cancelClass = useCancelTeacherClassMutation(sessionId);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CancelFormValues>({ resolver: zodResolver(cancelSchema), defaultValues: { reason: '' } });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await cancelClass.mutateAsync(values.reason.trim());
      showToast('Class cancelled', 'success');
      reset();
      onClose();
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  });

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <AppText variant="heading-sm" className="mb-4">
        Cancel this class
      </AppText>
      <Controller
        control={control}
        name="reason"
        render={({ field }) => (
          <InputField
            label="Reason"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.reason?.message}
            multiline
            maxLength={500}
            placeholder="Why is this class being cancelled?"
          />
        )}
      />
      <Button label="Cancel class" variant="destructive" className="mt-4" onPress={onSubmit} loading={cancelClass.isPending} />
      <Button label="Never mind" variant="secondary" className="mt-3" onPress={onClose} disabled={cancelClass.isPending} />
    </BottomSheet>
  );
}

const rescheduleSchema = z
  .object({
    startDate: z.string().regex(DATE_INPUT_REGEX, 'Use YYYY-MM-DD').refine(isValidCalendarDate, 'Enter a real date'),
    startTime: z.string().regex(TIME_INPUT_REGEX, 'Use 24-hour HH:mm'),
    endDate: z.string().regex(DATE_INPUT_REGEX, 'Use YYYY-MM-DD').refine(isValidCalendarDate, 'Enter a real date'),
    endTime: z.string().regex(TIME_INPUT_REGEX, 'Use 24-hour HH:mm'),
    reason: z.string().trim().min(5, 'At least 5 characters').max(500, 'Keep this under 500 characters'),
  })
  .refine(
    (values) => combineDateTimeToIso(values.endDate, values.endTime) > combineDateTimeToIso(values.startDate, values.startTime),
    { message: 'End must be after start', path: ['endTime'] },
  );
type RescheduleFormValues = z.infer<typeof rescheduleSchema>;

function RescheduleSheet({ visible, onClose, sessionId }: { visible: boolean; onClose: () => void; sessionId: string }) {
  const reschedule = useRescheduleTeacherClassMutation(sessionId);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RescheduleFormValues>({
    resolver: zodResolver(rescheduleSchema),
    defaultValues: { startDate: '', startTime: '', endDate: '', endTime: '', reason: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await reschedule.mutateAsync({
        startsAt: combineDateTimeToIso(values.startDate, values.startTime),
        endsAt: combineDateTimeToIso(values.endDate, values.endTime),
        reason: values.reason.trim(),
      });
      showToast('Class rescheduled', 'success');
      reset();
      onClose();
    } catch (error) {
      setFormError((error as NormalizedApiError).message);
    }
  });

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-4">
          Reschedule this class
        </AppText>
        <AppText variant="label" className="mb-2 text-text-secondary">
          New start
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

        <AppText variant="label" className="mb-2 mt-4 text-text-secondary">
          New end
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

        <Controller
          control={control}
          name="reason"
          render={({ field }) => (
            <InputField
              containerClassName="mt-4"
              label="Reason"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.reason?.message}
              multiline
              maxLength={500}
              placeholder="Why is this class being rescheduled?"
            />
          )}
        />

        {formError ? (
          <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button label="Save new time" className="mt-4" onPress={onSubmit} loading={reschedule.isPending} />
        <Button label="Never mind" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={reschedule.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}

const fallbackSchema = z.object({
  provider: z.string().trim().max(40, 'Keep this under 40 characters').optional(),
  reference: z
    .string()
    .trim()
    .min(3, 'Enter the full meeting link')
    .max(500, 'Keep this under 500 characters')
    .refine((value) => value.startsWith('https://'), 'Enter the full meeting link, starting with https://'),
  reason: z.string().trim().min(5, 'At least 5 characters').max(500, 'Keep this under 500 characters'),
});
type FallbackFormValues = z.infer<typeof fallbackSchema>;

function FallbackSheet({ visible, onClose, sessionId }: { visible: boolean; onClose: () => void; sessionId: string }) {
  const publishFallback = usePublishTeacherClassFallbackMutation(sessionId);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FallbackFormValues>({ resolver: zodResolver(fallbackSchema), defaultValues: { provider: '', reference: '', reason: '' } });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await publishFallback.mutateAsync({
        provider: values.provider?.trim() || undefined,
        reference: values.reference.trim(),
        reason: values.reason.trim(),
      });
      showToast('Fallback link published', 'success');
      reset();
      onClose();
    } catch (error) {
      setFormError((error as NormalizedApiError).message);
    }
  });

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-1">
          Publish a fallback link
        </AppText>
        <AppText variant="caption" className="mb-4 text-text-secondary">
          Use this when the real provider is down — students are redirected here instead.
        </AppText>
        <Controller
          control={control}
          name="reference"
          render={({ field }) => (
            <InputField
              label="Meeting link"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.reference?.message}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://..."
            />
          )}
        />
        <Controller
          control={control}
          name="provider"
          render={({ field }) => (
            <InputField
              containerClassName="mt-4"
              label="Provider (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.provider?.message}
              placeholder="e.g. Google Meet"
            />
          )}
        />
        <Controller
          control={control}
          name="reason"
          render={({ field }) => (
            <InputField
              containerClassName="mt-4"
              label="Reason"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.reason?.message}
              multiline
              maxLength={500}
              placeholder="Why is a fallback link needed?"
            />
          )}
        />
        {formError ? (
          <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Publish link" className="mt-4" onPress={onSubmit} loading={publishFallback.isPending} />
        <Button label="Never mind" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={publishFallback.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}

/**
 * Class detail — `GET /teacher/classes/{sessionId}` (`ClassSessionController::show()`).
 * "Start class" reuses the exact host-link logic the Dashboard's hero card
 * already uses (`useStartTeacherClassMutation`, resolve + `Linking.openURL`,
 * both `start_window_closed`/`host_link_unavailable` surfaced verbatim).
 * Cancel/Reschedule/Publish-fallback are each their own small
 * `react-hook-form` sheet.
 *
 * Reused verbatim (plain re-export) by `(admin)/classes/[sessionId].tsx` —
 * every navigation here is either `router.back()` or resolved at runtime
 * off the current route group (`isTeacherPortal`, above), so nothing in
 * this file hardcodes a `/(teacher)/...`-only path that would break under
 * Admin.
 */
export default function TeacherClassDetailScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const session = useTeacherClassQuery(sessionId);
  const startClass = useStartTeacherClassMutation();
  // This screen is reused verbatim by `(admin)/classes/[sessionId].tsx`
  // (a plain re-export — see that file), but `/(teacher)/attendance/...`
  // only exists under the Teacher portal group: an admin account has no
  // `teacher` role, so `(teacher)/_layout.tsx`'s own `useRequirePortalRole`
  // guard would bounce a navigation there straight back out. Reading the
  // current route group at runtime (rather than hardcoding the prefix)
  // lets the same file hide that one action under Admin instead of
  // linking somewhere it can't actually go — Admin has no attendance
  // register screen of its own yet (out of scope for this build).
  const segments = useSegments();
  const isTeacherPortal = segments[0] === '(teacher)';

  const [sheet, setSheet] = useState<'cancel' | 'reschedule' | 'fallback' | null>(null);

  async function handleStart() {
    if (!sessionId) return;
    try {
      const result = await startClass.mutateAsync(sessionId);
      void queryClient.invalidateQueries({ queryKey: ['teacher', 'classes'] });
      const url = resolveAssetUrl(result.redirectUrl);
      if (!url) throw new Error('No host link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      // `start_window_closed` / `host_link_unavailable` — surfaced as-is per
      // the backend's own wording, not string-matched for behavior.
      showToast((error as NormalizedApiError).message ?? 'Unable to start this class right now.', 'danger');
    }
  }

  if (!sessionId) return null;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title={session.data?.title ?? 'Class'} onBack={() => router.back()} />

      {session.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={160} radius={22} />
          <SkeletonBlock width="100%" height={52} radius={16} />
        </View>
      ) : session.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {session.error.message}
          </AppText>
          <Button label="Try again" onPress={() => session.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <Card variant="hero">
            <View className="flex-row items-start justify-between">
              <AppText variant="overline" className="flex-1">
                {session.data.courseTitle} · {session.data.batchTitle}
              </AppText>
              {session.data.status === 'live' ? <LiveBadge /> : statusPill(session.data.status)}
            </View>
            <AppText variant="heading-sm" className="mt-1" numberOfLines={2}>
              {session.data.title}
            </AppText>
            <AppText variant="body" className="mt-1 text-text-secondary">
              {formatDate(session.data.startsAt, { weekday: 'long', month: 'short', day: 'numeric' })}
            </AppText>
            <AppText variant="body" className="text-text-secondary">
              {formatTime(session.data.startsAt)} – {formatTime(session.data.endsAt)}
            </AppText>
            <AppText variant="caption" className="mt-2" numeric>
              {session.data.studentsCount} students
            </AppText>
            {session.data.instructions ? (
              <AppText variant="body" className="mt-3 text-text-secondary">
                {session.data.instructions}
              </AppText>
            ) : null}

            {session.data.canStart && session.data.startAvailable ? (
              <Button label="Start class" className="mt-4" onPress={handleStart} loading={startClass.isPending} />
            ) : session.data.status !== 'live' && session.data.status !== 'completed' && session.data.status !== 'cancelled' ? (
              <AppText variant="caption" className="mt-3 text-text-muted">
                The host link opens 30 minutes before the class starts.
              </AppText>
            ) : null}
          </Card>

          {session.data.fallbackActive ? (
            <Card variant="standard">
              <AppText variant="label">Fallback link active</AppText>
              {session.data.fallbackNote ? (
                <AppText variant="caption" className="mt-1 text-text-secondary">
                  {session.data.fallbackNote}
                </AppText>
              ) : null}
            </Card>
          ) : null}

          {isTeacherPortal ? (
            <Button
              label="Open attendance register"
              variant="secondary"
              onPress={() => router.push(`/(teacher)/attendance/${sessionId}` as never)}
            />
          ) : null}

          {session.data.status !== 'completed' && session.data.status !== 'cancelled' ? (
            <View style={{ gap: 12 }}>
              <Button label="Reschedule" variant="secondary" onPress={() => setSheet('reschedule')} />
              <Button label="Publish fallback link" variant="secondary" onPress={() => setSheet('fallback')} />
              <Button label="Cancel class" variant="destructive-outline" onPress={() => setSheet('cancel')} />
            </View>
          ) : null}
        </ScrollView>
      )}

      <CancelSheet visible={sheet === 'cancel'} onClose={() => setSheet(null)} sessionId={sessionId} />
      <RescheduleSheet visible={sheet === 'reschedule'} onClose={() => setSheet(null)} sessionId={sessionId} />
      <FallbackSheet visible={sheet === 'fallback'} onClose={() => setSheet(null)} sessionId={sessionId} />
    </View>
  );
}
