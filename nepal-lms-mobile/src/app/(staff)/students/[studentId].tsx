import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip, StatusPill, type StatusTone } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useStaffStudentQuery, useStaffSupportActionMutation } from '@/hooks/use-staff-students';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { formatDate } from '@/lib/data/format';
import type { StaffStudentStatus, StaffSupportActionType } from '@/types/lms';

const STATUS_TONE: Record<StaffStudentStatus, StatusTone> = {
  active: 'success',
  pending: 'warning',
  suspended: 'danger',
};

const STATUS_LABEL: Record<StaffStudentStatus, string> = {
  active: 'Active',
  pending: 'Pending',
  suspended: 'Suspended',
};

/** `StudentController::supportAction()`'s `outcome` machine strings, surfaced by lookup rather than shown raw. */
const OUTCOME_LABEL: Record<string, string> = {
  reset_link_sent: 'A password-reset link was emailed to the student.',
  no_email_on_file: 'No email is on file — the student has no email to send a reset link to.',
  sessions_revoked: 'All active sessions were signed out.',
  recorded_for_review: 'Recorded for a reviewer — contact changes are not applied immediately.',
};

const ACTION_LABEL: Record<StaffSupportActionType, string> = {
  'password-reset': 'Send password-reset link',
  'contact-correction': 'Flag a contact correction',
  'revoke-sessions': 'Sign out of all devices',
};

const supportActionSchema = z.object({
  action: z.enum(['password-reset', 'contact-correction', 'revoke-sessions']),
  reason: z.string().trim().min(5, 'At least 5 characters').max(1000, 'Keep this under 1,000 characters'),
});
type SupportActionFormValues = z.infer<typeof supportActionSchema>;

function SupportActionSheet({ visible, onClose, studentId }: { visible: boolean; onClose: () => void; studentId: string }) {
  const supportAction = useStaffSupportActionMutation(studentId);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SupportActionFormValues>({
    resolver: zodResolver(supportActionSchema),
    defaultValues: { action: 'password-reset', reason: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await supportAction.mutateAsync(values);
      showToast(OUTCOME_LABEL[result.outcome] ?? 'Done.', 'success');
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
          Account assistance
        </AppText>
        <Controller
          control={control}
          name="action"
          render={({ field }) => (
            <View style={{ gap: 8 }}>
              {(Object.keys(ACTION_LABEL) as StaffSupportActionType[]).map((action) => (
                <SelectableChip key={action} label={ACTION_LABEL[action]} selected={field.value === action} onPress={() => field.onChange(action)} />
              ))}
            </View>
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
              maxLength={1000}
              placeholder="Why is this needed? (audited)"
            />
          )}
        />
        {formError ? (
          <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Submit" className="mt-4" onPress={onSubmit} loading={supportAction.isPending} />
        <Button label="Never mind" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={supportAction.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}

/**
 * Student detail — `GET /staff/students/{student}` (`Staff\StudentController::show()`).
 * "Enroll in a course" is the primary action (hands off to
 * `students/[studentId]/enroll.tsx`); account-assistance actions
 * (`supportAction()`) live behind a secondary sheet since they're rarer.
 */
export default function StaffStudentDetailScreen() {
  const router = useRouter();
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  const student = useStaffStudentQuery(studentId);
  const [sheetOpen, setSheetOpen] = useState(false);

  if (!studentId) return null;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Student" onBack={() => router.back()} />

      {student.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={120} radius={22} />
          <SkeletonBlock width="100%" height={160} radius={16} />
        </View>
      ) : student.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {student.error.message}
          </AppText>
          <Button label="Try again" onPress={() => student.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <Card variant="hero">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-3">
                <AppText variant="heading-sm" numberOfLines={2}>
                  {student.data.name}
                </AppText>
                {student.data.studentCode ? (
                  <AppText variant="caption" className="mt-0.5">
                    {student.data.studentCode}
                  </AppText>
                ) : null}
              </View>
              <StatusPill label={STATUS_LABEL[student.data.status]} tone={STATUS_TONE[student.data.status]} />
            </View>
            {student.data.currentCourseTitle ? (
              <AppText variant="body" className="mt-3 text-text-secondary">
                Currently in {student.data.currentCourseTitle}
              </AppText>
            ) : (
              <AppText variant="body" className="mt-3 text-text-secondary">
                Not enrolled in any course yet.
              </AppText>
            )}
            <Button
              label="Enroll in a course"
              className="mt-4"
              onPress={() => router.push(`/(staff)/students/${studentId}/enroll` as never)}
            />
          </Card>

          <InsetGroup>
            <ListRow title="Mobile" trailing={<AppText variant="body">{student.data.mobile || '—'}</AppText>} />
            <ListRow title="Email" trailing={<AppText variant="body">{student.data.email ?? '—'}</AppText>} />
            <ListRow title="Joined" trailing={<AppText variant="body">{formatDate(student.data.joinedAt)}</AppText>} />
          </InsetGroup>

          <Button label="Account assistance" variant="secondary" onPress={() => setSheetOpen(true)} />
        </ScrollView>
      )}

      <SupportActionSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} studentId={studentId} />
    </View>
  );
}
