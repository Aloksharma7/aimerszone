import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useCancelStaffEnrollmentMutation, useStaffEnrollmentQuery } from '@/hooks/use-staff-enrollments';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { formatDate } from '@/lib/data/format';
import type { StaffEnrollmentStatus } from '@/types/lms';

const STATUS_TONE: Record<StaffEnrollmentStatus, StatusTone> = {
  active: 'success',
  pending: 'warning',
  paused: 'info',
  expired: 'danger',
  cancelled: 'danger',
};

const STATUS_LABEL: Record<StaffEnrollmentStatus, string> = {
  active: 'Active',
  pending: 'Pending',
  paused: 'Paused',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between" style={{ gap: 12 }}>
      <AppText variant="caption" className="text-text-secondary">
        {label}
      </AppText>
      <AppText variant="body-emphasis" className="flex-1 text-right" numberOfLines={2}>
        {value}
      </AppText>
    </View>
  );
}

const cancelSchema = z.object({ reason: z.string().trim().min(5, 'At least 5 characters').max(500, 'Keep this under 500 characters') });
type CancelFormValues = z.infer<typeof cancelSchema>;

function CancelSheet({ visible, onClose, enrollmentId }: { visible: boolean; onClose: () => void; enrollmentId: string }) {
  const cancelEnrollment = useCancelStaffEnrollmentMutation(enrollmentId);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CancelFormValues>({ resolver: zodResolver(cancelSchema), defaultValues: { reason: '' } });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const result = await cancelEnrollment.mutateAsync(values.reason.trim());
      showToast(result.message, 'success');
      reset();
      onClose();
    } catch (error) {
      const apiError = error as NormalizedApiError;
      // `already_cancelled` — surfaced verbatim via the backend's own
      // wording rather than a generic failure message.
      showToast(apiError.message, apiError.code === 'already_cancelled' ? 'info' : 'danger');
      if (apiError.code === 'already_cancelled') onClose();
    }
  });

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <AppText variant="heading-sm" className="mb-1">
        Cancel this enrollment
      </AppText>
      <AppText variant="caption" className="mb-4 text-text-secondary">
        The student loses access immediately. Payment and attendance history are unaffected.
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
            placeholder="Why is this enrollment being cancelled?"
          />
        )}
      />
      <Button label="Cancel enrollment" variant="destructive" className="mt-4" onPress={onSubmit} loading={cancelEnrollment.isPending} />
      <Button label="Never mind" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={cancelEnrollment.isPending} />
    </BottomSheet>
  );
}

/**
 * Enrollment detail — `GET /staff/enrollments/{enrollment}`
 * (`Staff\EnrollmentController::show()`). Cancel is the only destructive
 * action surfaced here; the backend's own `destroy()` (permanent delete,
 * 409 `enrollment_has_payment` whenever a real payment is behind the seat)
 * is deliberately never wired into this UI — its own docblock frames it as
 * a rare, dangerous escape hatch, not a normal staff action.
 */
export default function StaffEnrollmentDetailScreen() {
  const router = useRouter();
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const enrollment = useStaffEnrollmentQuery(enrollmentId);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (!enrollmentId) return null;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Enrollment" onBack={() => router.back()} />

      {enrollment.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={120} radius={22} />
          <SkeletonBlock width="100%" height={200} radius={16} />
        </View>
      ) : enrollment.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {enrollment.error.message}
          </AppText>
          <Button label="Try again" onPress={() => enrollment.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <Card variant="hero">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-3">
                <AppText variant="heading-sm" numberOfLines={2}>
                  {enrollment.data.studentName}
                </AppText>
                <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                  {enrollment.data.courseTitle} • {enrollment.data.batchTitle}
                </AppText>
              </View>
              <StatusPill label={STATUS_LABEL[enrollment.data.status]} tone={STATUS_TONE[enrollment.data.status]} />
            </View>
            {enrollment.data.cancellationReason ? (
              <AppText variant="caption" className="mt-3 text-danger-700 dark:text-danger-500">
                Cancelled: {enrollment.data.cancellationReason}
              </AppText>
            ) : null}
          </Card>

          <InsetGroup>
            <ListRow title="Student mobile" trailing={<AppText variant="body">{enrollment.data.studentMobile ?? '—'}</AppText>} />
            <ListRow title="Student email" trailing={<AppText variant="body">{enrollment.data.studentEmail ?? '—'}</AppText>} />
            <ListRow title="Source" trailing={<AppText variant="body">{enrollment.data.source ?? '—'}</AppText>} />
            <ListRow title="Has payment" trailing={<AppText variant="body">{enrollment.data.hasPayment ? 'Yes' : 'No'}</AppText>} />
          </InsetGroup>

          <View className="rounded-md border border-border bg-surface p-4" style={{ gap: 10 }}>
            <DetailRow label="Access starts" value={formatDate(enrollment.data.accessStartAt)} />
            <DetailRow label="Access ends" value={formatDate(enrollment.data.accessEndAt)} />
            <DetailRow label="Activated" value={formatDate(enrollment.data.activatedAt)} />
            <DetailRow label="Created" value={formatDate(enrollment.data.createdAt)} />
          </View>

          <View className="rounded-md border border-border bg-surface p-4" style={{ gap: 10 }}>
            <DetailRow label="Attendance" value={`${enrollment.data.attendancePercent ?? 0}%`} />
            <DetailRow label="Recordings" value={`${enrollment.data.recordingPercent ?? 0}%`} />
            <DetailRow label="Tests" value={`${enrollment.data.testPercent ?? 0}%`} />
            <DetailRow label="Overall" value={`${enrollment.data.overallPercent ?? 0}%`} />
          </View>

          {enrollment.data.status !== 'cancelled' ? (
            <Button label="Cancel enrollment" variant="destructive-outline" onPress={() => setCancelOpen(true)} />
          ) : null}
        </ScrollView>
      )}

      <CancelSheet visible={cancelOpen} onClose={() => setCancelOpen(false)} enrollmentId={enrollmentId} />
    </View>
  );
}
