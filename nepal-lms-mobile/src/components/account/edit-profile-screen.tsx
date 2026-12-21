import { zodResolver } from '@hookform/resolvers/zod';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useAccountProfileQuery, useRemoveAvatarMutation, useUpdateProfileMutation, useUploadAvatarMutation } from '@/hooks/use-account';
import type { NormalizedApiError } from '@/lib/api/contracts';

const schema = z.object({
  name: z.string().min(1, 'Enter your name'),
  email: z.union([z.literal(''), z.string().email('Enter a valid email')]),
  mobile: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

/**
 * Edit profile — DESIGN-SYSTEM.md §8.7. `PATCH /account/profile` (name,
 * email, mobile) plus the avatar upload/remove pair. Changing `email`
 * clears `email_verified_at` server-side (API-CONTRACT.md), so a note
 * appears only when the submitted email differs from what's on file.
 *
 * Shared across every portal — `/api/v1/account/*` is role-agnostic (see
 * `routes/api.php`'s `account` group). `src/app/(student)/profile/edit.tsx`
 * and `src/app/(teacher)/profile/edit.tsx` are both one-line re-exports of
 * this component; never fork the logic per portal.
 */
export function EditProfileScreen() {
  const router = useRouter();
  const profile = useAccountProfileQuery();
  const updateProfile = useUpdateProfileMutation();
  const uploadAvatar = useUploadAvatarMutation();
  const removeAvatar = useRemoveAvatarMutation();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: profile.data
      ? { name: profile.data.name, email: profile.data.email ?? '', mobile: profile.data.mobile ?? '' }
      : undefined,
    defaultValues: { name: '', email: '', mobile: '' },
  });

  async function handlePickAvatar() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast('Photo library access is needed to change your avatar.', 'danger');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    try {
      // On Android, `allowsEditing`'s crop step can hand back a `content://`
      // URI instead of a plain `file://` path. React Native's multipart
      // upload can fail to read a `content://` URI reliably, which surfaces
      // as a generic "check your connection" network error even though
      // nothing is actually wrong with the connection. Copying into the
      // app's own cache directory first guarantees a `file://` path that
      // FormData can always read, regardless of what the picker returned.
      const sourceFile = new File(asset.uri);
      const localFile = new File(Paths.cache, `avatar-${Date.now()}${sourceFile.extension || '.jpg'}`);
      await sourceFile.copy(localFile);
      await uploadAvatar.mutateAsync({
        uri: localFile.uri,
        fileName: asset.fileName ?? localFile.name,
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
      showToast('Profile photo updated.', 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  async function handleRemoveAvatar() {
    try {
      await removeAvatar.mutateAsync();
      showToast('Profile photo removed.', 'success');
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const previousEmail = profile.data?.email ?? '';
      const nextEmail = values.email.trim();
      await updateProfile.mutateAsync({
        name: values.name.trim(),
        email: nextEmail === '' ? null : nextEmail,
        mobile: values.mobile?.trim() === '' ? null : values.mobile?.trim(),
      });
      showToast(
        nextEmail !== previousEmail ? 'Profile updated. Check your inbox to verify your new email.' : 'Profile updated.',
        'success',
      );
      router.back();
    } catch (error) {
      const normalized = error as NormalizedApiError;
      const fieldErrors = normalized.validation;
      if (fieldErrors?.name?.[0]) setError('name', { message: fieldErrors.name[0] });
      if (fieldErrors?.email?.[0]) setError('email', { message: fieldErrors.email[0] });
      if (fieldErrors?.mobile?.[0]) setError('mobile', { message: fieldErrors.mobile[0] });
      if (!fieldErrors) setFormError(normalized.message);
    }
  });

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Edit profile" onBack={() => router.back()} />

      {profile.isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={COLORS.accent[600]} />
        </View>
      ) : profile.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700">
            {profile.error.message}
          </AppText>
          <Button label="Try again" onPress={() => profile.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            <View className="items-center px-5 pb-6 pt-8">
              <View>
                <Avatar uri={profile.data.avatarUrl} name={profile.data.name} size={96} />
                {uploadAvatar.isPending ? (
                  <View className="absolute inset-0 items-center justify-center rounded-full bg-black/40">
                    <ActivityIndicator color="#FFFFFF" />
                  </View>
                ) : null}
              </View>
              <Pressable onPress={handlePickAvatar} disabled={uploadAvatar.isPending} className="mt-3">
                <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                  Change photo
                </AppText>
              </Pressable>
              {profile.data.avatarUrl ? (
                <Pressable onPress={handleRemoveAvatar} disabled={removeAvatar.isPending} className="mt-1">
                  <AppText variant="caption" className="text-danger-700 dark:text-danger-500">
                    Remove photo
                  </AppText>
                </Pressable>
              ) : null}
            </View>

            <View className="px-5">
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <InputField
                    label="Name"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.name?.message}
                    containerClassName="mb-4"
                  />
                )}
              />
              <Controller
                control={control}
                name="email"
                render={({ field }) => (
                  <InputField
                    label="Email"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    error={errors.email?.message}
                    containerClassName="mb-1"
                  />
                )}
              />
              <AppText variant="caption" className="mb-4 text-text-secondary">
                Changing your email will require re-verifying it.
              </AppText>
              <Controller
                control={control}
                name="mobile"
                render={({ field }) => (
                  <InputField
                    label="Mobile"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    keyboardType="phone-pad"
                    error={errors.mobile?.message}
                    containerClassName="mb-6"
                  />
                )}
              />

              {formError ? (
                <AppText variant="caption" className="mb-4 text-danger-700 dark:text-danger-500">
                  {formError}
                </AppText>
              ) : null}

              <Button label="Save changes" onPress={onSubmit} loading={updateProfile.isPending} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
