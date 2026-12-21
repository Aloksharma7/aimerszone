import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Switch, View } from 'react-native';

import {
  AdminCourseFormFields,
  adminCourseFormDirtyPayload,
  ADMIN_COURSE_SERVER_FIELD_MAP,
  useAdminCourseForm,
} from '@/components/admin/admin-course-form';
import { DetailAppBar } from '@/components/ui/app-bar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CourseThumbnail } from '@/components/courses/course-thumbnail';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useAdminCategoriesQuery } from '@/hooks/use-admin-categories';
import {
  useAdminCourseQuery,
  useArchiveAdminCourseMutation,
  useDeleteAdminCourseThumbnailMutation,
  useUpdateAdminCourseMutation,
  useUploadAdminCourseThumbnailMutation,
} from '@/hooks/use-admin-courses';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { AdminCategory, AdminCourse } from '@/types/lms';

function ArchiveSheet({ visible, onClose, courseId, onArchived }: { visible: boolean; onClose: () => void; courseId: string; onArchived: () => void }) {
  const archive = useArchiveAdminCourseMutation(courseId);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleConfirm() {
    setFormError(null);
    try {
      const result = await archive.mutateAsync();
      showToast(result.message, 'success');
      onArchived();
    } catch (error) {
      // `course_in_use` (active enrollments) / `course_has_open_batches` (both 409) — surfaced verbatim.
      setFormError((error as NormalizedApiError).message);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-2">
          Archive course
        </AppText>
        <AppText variant="body" className="mb-4 text-text-secondary">
          This is a soft, reversible archive — not a permanent delete. Enrolment history and receipts are unaffected, and it can be restored later from the Archived filter on the Courses list.
        </AppText>
        {formError ? (
          <AppText variant="body" className="mb-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Archive course" variant="destructive" onPress={handleConfirm} loading={archive.isPending} />
        <Button label="Cancel" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={archive.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}

/**
 * Everything below the thumbnail/published header — split out so
 * `useAdminCourseForm(course)` (and its slug-lock state) is only ever
 * constructed once `course` has actually loaded, the same reason
 * `(admin)/users/[userId].tsx`'s `EditDetailsSheet` only mounts once
 * `detail.data` exists rather than trying to re-sync `defaultValues` after
 * an async fetch resolves.
 */
function CourseEditForm({ course, categories, courseId }: { course: AdminCourse; categories: AdminCategory[]; courseId: string }) {
  const form = useAdminCourseForm(course);
  const updateCourse = useUpdateAdminCourseMutation(courseId);
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const payload = adminCourseFormDirtyPayload(values, form.formState.dirtyFields);
    if (Object.keys(payload).length === 0) {
      showToast('Nothing to save.', 'success');
      return;
    }
    try {
      await updateCourse.mutateAsync(payload);
      showToast('Course updated.', 'success');
      form.reset(values);
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'validation_failed' && apiError.validation) {
        for (const [serverField, messages] of Object.entries(apiError.validation)) {
          const formField = ADMIN_COURSE_SERVER_FIELD_MAP[serverField];
          if (formField && messages[0]) form.setError(formField, { message: messages[0] });
        }
        return;
      }
      setFormError(apiError.message);
    }
  });

  return (
    <View style={{ gap: 20 }}>
      <AdminCourseFormFields form={form} categories={categories} showPublishedSwitch={false} />
      {formError ? (
        <AppText variant="body" className="text-danger-700 dark:text-danger-500">
          {formError}
        </AppText>
      ) : null}
      <Button label="Save changes" onPress={onSubmit} loading={updateCourse.isPending} />
    </View>
  );
}

/**
 * Course detail/edit — `GET /admin/courses/{course}`
 * (`Admin\CourseController::show()`). Every lifecycle action lives behind
 * its own confirm step (mirrors the Users detail's "Archive account"
 * sheet), with every named error code surfaced verbatim.
 *
 * The Published switch here calls `update()` directly and immediately —
 * unlike the rest of the form, it's a real live toggle, not something that
 * waits for "Save changes" (matching how the task frames it: a quick,
 * reversible state flip, distinct from the bigger, confirmation-gated
 * Archive action below it).
 */
export default function AdminCourseDetailScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const detail = useAdminCourseQuery(courseId);
  const categories = useAdminCategoriesQuery();
  const updateCourse = useUpdateAdminCourseMutation(courseId);
  const uploadThumbnail = useUploadAdminCourseThumbnailMutation(courseId);
  const deleteThumbnail = useDeleteAdminCourseThumbnailMutation(courseId);
  const [published, setPublished] = useState<boolean | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | undefined | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

  if (!courseId) return null;

  const effectivePublished = published ?? detail.data?.published ?? false;
  const effectiveThumbnailUrl = thumbnailUrl !== null ? thumbnailUrl : detail.data?.thumbnailUrl;

  async function handleTogglePublished(next: boolean) {
    setPublished(next);
    try {
      await updateCourse.mutateAsync({ published: next });
      showToast(next ? 'Course published.' : 'Course moved to draft.', 'success');
    } catch (error) {
      setPublished(!next);
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  async function pickThumbnail(source: 'camera' | 'library') {
    const permission =
      source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast(source === 'camera' ? 'Camera access is needed to take a photo.' : 'Photo library access is needed to select a photo.', 'danger');
      return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: true, aspect: [4, 3] })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [4, 3] });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    try {
      // Same `content://` -> `file://` normalization fix as
      // `(student)/profile/edit.tsx`'s `handlePickAvatar` — on Android the
      // picker's crop step can hand back a `content://` URI that React
      // Native's multipart upload can't reliably read. Copying into the
      // app's own cache directory first guarantees a `file://` path
      // FormData can always read.
      const sourceFile = new File(asset.uri);
      const localFile = new File(Paths.cache, `course-thumbnail-${Date.now()}${sourceFile.extension || '.jpg'}`);
      await sourceFile.copy(localFile);
      const uploaded = await uploadThumbnail.mutateAsync({
        uri: localFile.uri,
        fileName: asset.fileName ?? localFile.name,
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
      setThumbnailUrl(uploaded.thumbnailUrl ?? undefined);
      showToast('Thumbnail updated.', 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  async function handleRemoveThumbnail() {
    try {
      await deleteThumbnail.mutateAsync();
      setThumbnailUrl(undefined);
      showToast('Thumbnail removed.', 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Course" onBack={() => router.back()} />

      {detail.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={220} radius={22} />
          <SkeletonBlock width="100%" height={160} radius={16} />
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
            <View className="items-center">
              <View>
                <CourseThumbnail uri={effectiveThumbnailUrl} width={200} radius={16} />
                {uploadThumbnail.isPending || deleteThumbnail.isPending ? (
                  <View className="absolute inset-0 items-center justify-center rounded-lg bg-black/40">
                    <ActivityIndicator color="#FFFFFF" />
                  </View>
                ) : null}
              </View>
            </View>
            <View className="mt-4 flex-row" style={{ gap: 8 }}>
              <Button label="Replace" variant="secondary" fullWidth={false} className="flex-1" onPress={() => pickThumbnail('library')} disabled={uploadThumbnail.isPending} />
              <Button label="Take photo" variant="secondary" fullWidth={false} className="flex-1" onPress={() => pickThumbnail('camera')} disabled={uploadThumbnail.isPending} />
            </View>
            {effectiveThumbnailUrl ? (
              <Button
                label="Remove thumbnail"
                variant="destructive-outline"
                className="mt-2"
                onPress={handleRemoveThumbnail}
                loading={deleteThumbnail.isPending}
              />
            ) : null}
          </Card>

          <Card variant="standard">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <AppText variant="body-emphasis">Published</AppText>
                <AppText variant="caption" className="mt-0.5 text-text-secondary">
                  Live — takes effect immediately, no need to save.
                </AppText>
              </View>
              <Switch value={effectivePublished} onValueChange={handleTogglePublished} trackColor={{ true: COLORS.accent[600], false: COLORS.light.borderStrong }} />
            </View>
          </Card>

          <CourseEditForm course={detail.data} categories={categories.data ?? []} courseId={courseId} />

          <Button label="Archive course" variant="destructive-outline" onPress={() => setArchiveOpen(true)} />
        </ScrollView>
      )}

      {detail.data ? <ArchiveSheet visible={archiveOpen} onClose={() => setArchiveOpen(false)} courseId={courseId} onArchived={() => router.back()} /> : null}
    </View>
  );
}
