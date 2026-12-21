import { zodResolver } from '@hookform/resolvers/zod';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip, StatusPill } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { InputField } from '@/components/ui/input';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import {
  useFinalizeTeacherAttendanceMutation,
  useReopenTeacherAttendanceMutation,
  useSaveTeacherAttendanceMutation,
  useTeacherAttendanceSessionQuery,
} from '@/hooks/use-teacher-attendance';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { TeacherAttendanceParticipantInput } from '@/lib/data/teacher';
import { formatDate, formatTime } from '@/lib/data/format';
import type { AttendanceStatusValue, TeacherAttendanceParticipant } from '@/types/lms';

const STATUS_OPTIONS: { value: AttendanceStatusValue; label: string }[] = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Late' },
  { value: 'excused', label: 'Excused' },
  { value: 'review', label: 'Review' },
];

type LocalMark = { status: AttendanceStatusValue; overrideReason: string | null };

function StatCell({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-1 items-center justify-center px-2 py-3">
      <AppText variant="heading" numeric>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5 text-center">
        {label}
      </AppText>
    </View>
  );
}

const reopenSchema = z.object({
  reason: z.string().trim().min(10, 'At least 10 characters').max(500, 'Keep this under 500 characters'),
});
type ReopenFormValues = z.infer<typeof reopenSchema>;

function ReopenSheet({ visible, onClose, sessionId }: { visible: boolean; onClose: () => void; sessionId: string }) {
  const reopen = useReopenTeacherAttendanceMutation(sessionId);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReopenFormValues>({ resolver: zodResolver(reopenSchema), defaultValues: { reason: '' } });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await reopen.mutateAsync(values.reason.trim());
      showToast('Register reopened', 'success');
      reset();
      onClose();
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  });

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <AppText variant="heading-sm" className="mb-1">
        Reopen this register
      </AppText>
      <AppText variant="caption" className="mb-4 text-text-secondary">
        An administrative override — the register becomes editable again and progress recalculates once it&apos;s finalized again.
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
            placeholder="Why does this register need to be reopened?"
          />
        )}
      />
      <Button label="Reopen register" className="mt-4" onPress={onSubmit} loading={reopen.isPending} />
      <Button label="Never mind" variant="secondary" className="mt-3" onPress={onClose} disabled={reopen.isPending} />
    </BottomSheet>
  );
}

/**
 * Attendance register — `GET /teacher/classes/{sessionId}/attendance`
 * (`AttendanceController::show()`). Each participant gets a compact
 * `SelectableChip` row across all 5 `AttendanceStatus` values; local edits
 * are held in component state and sent as a batch on Save/Finalize (the
 * backend takes the whole `participants` array either way, not per-row
 * calls). Finalize is blocked client-side while anyone is still `review`
 * (the same 422 the server would return, `attendance_undecided`, is shown
 * verbatim as a fallback if it slips through). Reopen only appears once
 * finalized, per `AttendanceController::reopen()` being a distinct
 * administrative action from save()/finalize().
 */
export default function TeacherAttendanceSessionScreen() {
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const attendance = useTeacherAttendanceSessionQuery(sessionId);
  const saveDraft = useSaveTeacherAttendanceMutation(sessionId ?? '');
  const finalize = useFinalizeTeacherAttendanceMutation(sessionId ?? '');

  const [marks, setMarks] = useState<Record<string, LocalMark>>({});
  const [initializedKey, setInitializedKey] = useState<string | null>(null);
  const [reopenOpen, setReopenOpen] = useState(false);

  useEffect(() => {
    if (!attendance.data) return;
    const key = `${sessionId}-${attendance.data.summary.finalized}`;
    if (initializedKey === key) return;
    const next: Record<string, LocalMark> = {};
    for (const participant of attendance.data.participants) {
      next[participant.studentId] = { status: participant.attendanceStatus, overrideReason: participant.overrideReason };
    }
    setMarks(next);
    setInitializedKey(key);
  }, [attendance.data, sessionId, initializedKey]);

  if (!sessionId) return null;

  const finalized = attendance.data?.summary.finalized ?? false;
  const undecidedCount = Object.values(marks).filter((mark) => mark.status === 'review').length;

  function buildPayload(): TeacherAttendanceParticipantInput[] {
    return Object.entries(marks).map(([studentId, mark]) => ({
      studentId,
      attendanceStatus: mark.status,
      overrideReason: mark.overrideReason,
    }));
  }

  async function handleSave() {
    try {
      await saveDraft.mutateAsync(buildPayload());
      showToast('Draft saved', 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  async function handleFinalize() {
    if (undecidedCount > 0) {
      showToast(`${undecidedCount} student(s) are still marked for review. Resolve them before finalizing.`, 'danger');
      return;
    }
    try {
      await finalize.mutateAsync(buildPayload());
      showToast('Attendance finalized', 'success');
    } catch (error) {
      // Defensive fallback for `422 attendance_undecided` — shown exactly as
      // the backend words it, in case the client-side guard above and the
      // server ever disagree on what counts as still-undecided.
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title={attendance.data?.session.title ?? 'Attendance'} onBack={() => router.back()} />

      {attendance.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={64} radius={16} />
          <SkeletonBlock width="100%" height={72} radius={16} />
          <SkeletonBlock width="100%" height={72} radius={16} />
        </View>
      ) : attendance.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {attendance.error.message}
          </AppText>
          <Button label="Try again" onPress={() => attendance.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <>
          <FlashList<TeacherAttendanceParticipant>
            data={attendance.data.participants}
            keyExtractor={(participant) => participant.studentId}
            extraData={marks}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 140 }}
            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
            ListHeaderComponent={
              <View style={{ gap: 12, marginBottom: 16 }}>
                <View>
                  <AppText variant="caption" className="text-text-secondary">
                    {attendance.data.session.batchTitle}
                  </AppText>
                  <AppText variant="caption" className="text-text-muted">
                    {formatDate(attendance.data.session.startsAt)} · {formatTime(attendance.data.session.startsAt)}
                  </AppText>
                </View>
                <View className="flex-row items-center justify-between">
                  <StatusPill label={finalized ? 'Finalized' : 'Pending'} tone={finalized ? 'success' : 'warning'} />
                  {undecidedCount > 0 && !finalized ? (
                    <AppText variant="caption" className="text-warning-700 dark:text-warning-500">
                      {undecidedCount} still under review
                    </AppText>
                  ) : null}
                </View>
                <View className="flex-row items-stretch rounded-md border border-border bg-surface">
                  <StatCell label="Enrolled" value={attendance.data.summary.enrolled} />
                  <View className="w-px bg-border" />
                  <StatCell label="Matched" value={attendance.data.summary.matched} />
                  <View className="w-px bg-border" />
                  <StatCell label="Unmatched" value={attendance.data.summary.unmatched} />
                  <View className="w-px bg-border" />
                  <StatCell label="Needs review" value={attendance.data.summary.needsReview} />
                </View>
              </View>
            }
            ListEmptyComponent={
              <EmptyState icon="users" title="No students enrolled" description="Enrolled students will show up here to mark." />
            }
            renderItem={({ item }) => {
              const mark = marks[item.studentId] ?? { status: item.attendanceStatus, overrideReason: item.overrideReason };
              return (
                <View className="rounded-md border border-border bg-surface p-3">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.studentName}
                  </AppText>
                  {item.participantName ? (
                    <AppText variant="caption" className="mt-0.5 text-text-muted" numberOfLines={1}>
                      Matched: {item.participantName} ({item.matchConfidence})
                    </AppText>
                  ) : null}
                  <View className="mt-2 flex-row flex-wrap" style={{ gap: 8 }}>
                    {STATUS_OPTIONS.map((option) => (
                      <SelectableChip
                        key={option.value}
                        label={option.label}
                        selected={mark.status === option.value}
                        onPress={
                          finalized
                            ? undefined
                            : () =>
                                setMarks((prev) => ({
                                  ...prev,
                                  [item.studentId]: { status: option.value, overrideReason: mark.overrideReason },
                                }))
                        }
                      />
                    ))}
                  </View>
                </View>
              );
            }}
          />

          <View className="border-t border-border bg-surface px-5 pb-6 pt-3" style={{ gap: 10 }}>
            {finalized ? (
              <Button label="Reopen register" variant="destructive-outline" onPress={() => setReopenOpen(true)} />
            ) : (
              <>
                <Button label="Save draft" variant="secondary" onPress={handleSave} loading={saveDraft.isPending} />
                <Button label="Finalize" onPress={handleFinalize} loading={finalize.isPending} />
              </>
            )}
          </View>
        </>
      )}

      <ReopenSheet visible={reopenOpen} onClose={() => setReopenOpen(false)} sessionId={sessionId} />
    </View>
  );
}
