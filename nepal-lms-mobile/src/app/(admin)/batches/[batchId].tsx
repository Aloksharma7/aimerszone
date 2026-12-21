import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import {
  ADMIN_BATCH_SERVER_FIELD_MAP,
  ADMIN_BATCH_STATUS_OPTIONS,
  AdminBatchFormFields,
  adminBatchFormDirtyPayload,
  useAdminBatchForm,
} from '@/components/admin/admin-batch-form';
import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ProgressBar } from '@/components/courses/progress-bar';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useAdminBatchQuery, useArchiveAdminBatchMutation, useUpdateAdminBatchMutation } from '@/hooks/use-admin-batches';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { AdminBatch } from '@/types/lms';

const STATUS_TONE: Record<string, StatusTone> = {
  draft: 'info',
  open: 'success',
  ongoing: 'success',
  completed: 'info',
  closed: 'warning',
  cancelled: 'danger',
};

function statusLabel(status: AdminBatch['status']): string {
  return ADMIN_BATCH_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

function ArchiveSheet({ visible, onClose, batchId, onArchived }: { visible: boolean; onClose: () => void; batchId: string; onArchived: () => void }) {
  const archive = useArchiveAdminBatchMutation(batchId);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleConfirm() {
    setFormError(null);
    try {
      const result = await archive.mutateAsync();
      showToast(result.message, 'success');
      onArchived();
    } catch (error) {
      // `batch_in_use` (active students) / `batch_has_pending_payments` (both 409) — surfaced verbatim.
      setFormError((error as NormalizedApiError).message);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-2">
          Archive batch
        </AppText>
        <AppText variant="body" className="mb-4 text-text-secondary">
          This is a soft, reversible archive — not a permanent delete. Payment and attendance history are unaffected, and it can be restored later from the Archived filter on the Batches list.
        </AppText>
        {formError ? (
          <AppText variant="body" className="mb-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Archive batch" variant="destructive" onPress={handleConfirm} loading={archive.isPending} />
        <Button label="Cancel" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={archive.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}

/** Split out for the same reason as Courses' `CourseEditForm` — `useAdminBatchForm(batch)` should only ever be constructed once `batch` has actually loaded. */
function BatchEditForm({ batch, batchId }: { batch: AdminBatch; batchId: string }) {
  const form = useAdminBatchForm(batch);
  const updateBatch = useUpdateAdminBatchMutation(batchId);
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const payload = adminBatchFormDirtyPayload(values, form.formState.dirtyFields);
    if (Object.keys(payload).length === 0) {
      showToast('Nothing to save.', 'success');
      return;
    }
    try {
      await updateBatch.mutateAsync(payload);
      showToast('Batch updated.', 'success');
      form.reset(values);
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'validation_failed' && apiError.validation) {
        for (const [serverField, messages] of Object.entries(apiError.validation)) {
          const formField = ADMIN_BATCH_SERVER_FIELD_MAP[serverField];
          if (formField && messages[0]) form.setError(formField, { message: messages[0] });
        }
        return;
      }
      setFormError(apiError.message);
    }
  });

  return (
    <View style={{ gap: 20 }}>
      <AdminBatchFormFields form={form} initialCourseTitle={batch.courseTitle} />
      {formError ? (
        <AppText variant="body" className="text-danger-700 dark:text-danger-500">
          {formError}
        </AppText>
      ) : null}
      <Button label="Save changes" onPress={onSubmit} loading={updateBatch.isPending} />
    </View>
  );
}

/**
 * Batch detail/edit — `GET /admin/batches/{batch}`
 * (`Admin\BatchController::show()`), which — like `CourseController::show()`
 * — resolves against the non-trashed scope only, so this screen is
 * unreachable for an archived batch (the list shows "Restore" inline
 * instead of navigating here for those rows).
 */
export default function AdminBatchDetailScreen() {
  const router = useRouter();
  const { batchId } = useLocalSearchParams<{ batchId: string }>();
  const detail = useAdminBatchQuery(batchId);
  const [archiveOpen, setArchiveOpen] = useState(false);

  if (!batchId) return null;

  const percent = detail.data && detail.data.capacity > 0 ? Math.min(100, (detail.data.studentsCount / detail.data.capacity) * 100) : 0;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Batch" onBack={() => router.back()} />

      {detail.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={140} radius={22} />
          <SkeletonBlock width="100%" height={200} radius={16} />
        </View>
      ) : detail.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {detail.error.message}
          </AppText>
          <Button label="Try again" onPress={() => detail.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <Card variant="hero">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-3">
                <AppText variant="heading-sm" numberOfLines={2}>
                  {detail.data.title}
                </AppText>
                <AppText variant="body" className="mt-1 text-text-secondary" numberOfLines={1}>
                  {detail.data.courseTitle}
                </AppText>
              </View>
              <StatusPill label={statusLabel(detail.data.status)} tone={STATUS_TONE[detail.data.status] ?? 'info'} />
            </View>
            <AppText variant="caption" className="mt-3 text-text-muted" numberOfLines={1}>
              {detail.data.teacherNames.length > 0 ? detail.data.teacherNames.join(', ') : 'No teacher assigned'}
            </AppText>
            <View className="mt-3">
              <View className="mb-1 flex-row items-center justify-between">
                <AppText variant="caption" numeric>
                  {detail.data.capacity > 0 ? `${detail.data.studentsCount}/${detail.data.capacity} students` : `${detail.data.studentsCount} students`}
                </AppText>
              </View>
              {detail.data.capacity > 0 ? <ProgressBar percent={percent} /> : null}
            </View>
          </Card>

          <BatchEditForm batch={detail.data} batchId={batchId} />

          <Button label="Archive batch" variant="destructive-outline" onPress={() => setArchiveOpen(true)} />
        </ScrollView>
      )}

      {detail.data ? <ArchiveSheet visible={archiveOpen} onClose={() => setArchiveOpen(false)} batchId={batchId} onArchived={() => router.back()} /> : null}
    </View>
  );
}
