import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { AdminCourseFormFields, adminCourseFormValuesToPayload, ADMIN_COURSE_SERVER_FIELD_MAP, useAdminCourseForm } from '@/components/admin/admin-course-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CourseThumbnail } from '@/components/courses/course-thumbnail';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { useAdminCategoriesQuery } from '@/hooks/use-admin-categories';
import { useCreateAdminCourseMutation, useUploadAdminCourseThumbnailMutation } from '@/hooks/use-admin-courses';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { AdminCourseCreateResult } from '@/types/lms';

function ThumbnailStep({ result, onDone }: { result: AdminCourseCreateResult; onDone: () => void }) {
  const uploadThumbnail = useUploadAdminCourseThumbnailMutation(result.id);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | undefined>(undefined);

  async function pickThumbnail(source: 'camera' | 'library') {
    const permission =
      source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast(source === 'camera' ? 'Camera access is needed to take a photo.' : 'Photo library access is needed to select a photo.', 'danger');
      return;
    }
    const result2 =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: true, aspect: [4, 3] })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [4, 3] });
    if (result2.canceled || result2.assets.length === 0) return;
    const asset = result2.assets[0];
    try {
      // Same `content://` -> `file://` normalization fix as
      // `(student)/profile/edit.tsx`'s `handlePickAvatar` — on Android the
      // picker (especially after the `allowsEditing` crop step) can hand
      // back a `content://` URI that React Native's multipart upload can't
      // reliably read, surfacing as a generic network error. Copying into
      // the app's own cache directory first guarantees a `file://` path
      // FormData can always read.
      const sourceFile = new File(asset.uri);
      const localFile = new File(Paths.cache, `course-thumbnail-${Date.now()}${sourceFile.extension || '.jpg'}`);
      await sourceFile.copy(localFile);
      const uploaded = await uploadThumbnail.mutateAsync({
        uri: localFile.uri,
        fileName: asset.fileName ?? localFile.name,
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
      setThumbnailUrl(uploaded.thumbnailUrl);
      showToast('Thumbnail uploaded.', 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  return (
    <View className="flex-1 px-5 pt-6" style={{ gap: 16 }}>
      <Card variant="hero">
        <AppText variant="overline">Course created</AppText>
        <AppText variant="body" className="mt-1 text-text-secondary">
          Add a thumbnail now, or skip and add one later from the course&apos;s own page.
        </AppText>
        <View className="mt-4 items-center">
          <View>
            <CourseThumbnail uri={thumbnailUrl} width={220} radius={16} />
            {uploadThumbnail.isPending ? (
              <View className="absolute inset-0 items-center justify-center rounded-lg bg-black/40">
                <ActivityIndicator color="#FFFFFF" />
              </View>
            ) : null}
          </View>
        </View>
        <View className="mt-4 flex-row" style={{ gap: 8 }}>
          <Button label="Choose photo" variant="secondary" fullWidth={false} className="flex-1" onPress={() => pickThumbnail('library')} disabled={uploadThumbnail.isPending} />
          <Button label="Take photo" variant="secondary" fullWidth={false} className="flex-1" onPress={() => pickThumbnail('camera')} disabled={uploadThumbnail.isPending} />
        </View>
      </Card>
      <Button label="Done" onPress={onDone} />
    </View>
  );
}

/**
 * New course — `POST /admin/courses` (`Admin\CourseController::store()`).
 * Mirrors the Users portal's "New user" flow: the form first, then (since
 * `uploadThumbnail()` needs an existing course id) an optional post-create
 * thumbnail step, same create-then-upload sequencing `/account/avatar`
 * uses for the profile photo.
 *
 * Two explicit buttons ("Save as draft" / "Save and publish") drive
 * `published` here rather than the shared form's own switch — see
 * `AdminCourseFormFields`'s `showPublishedSwitch` comment — so the create
 * screen's fields render without it.
 */
export default function NewAdminCourseScreen() {
  const router = useRouter();
  const categories = useAdminCategoriesQuery();
  const createCourse = useCreateAdminCourseMutation();
  const form = useAdminCourseForm();
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<AdminCourseCreateResult | null>(null);

  const onSubmit = (publish: boolean) =>
    form.handleSubmit(async (values) => {
      setFormError(null);
      try {
        const result = await createCourse.mutateAsync({ ...adminCourseFormValuesToPayload(values), published: publish });
        setCreated(result);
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

  if (created) {
    return (
      <View className="flex-1 bg-background">
        <DetailAppBar title="Course created" />
        <ThumbnailStep result={created} onDone={() => router.replace(`/(admin)/courses/${created.id}` as never)} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="New course" onBack={() => router.back()} />
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <AdminCourseFormFields form={form} categories={categories.data ?? []} showPublishedSwitch={false} />

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <View style={{ gap: 10 }}>
          <Button label="Save and publish" onPress={onSubmit(true)} loading={createCourse.isPending} />
          <Button label="Save as draft" variant="secondary" onPress={onSubmit(false)} loading={createCourse.isPending} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
