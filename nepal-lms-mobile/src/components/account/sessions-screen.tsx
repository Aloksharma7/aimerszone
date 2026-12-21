import { zodResolver } from '@hookform/resolvers/zod';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useAccountProfileQuery, useRevokeOtherSessionsMutation } from '@/hooks/use-account';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { formatDate, formatTime } from '@/lib/data/format';
import type { AccountSession } from '@/types/lms';

const passwordSchema = z.object({
  password: z.string().min(1, 'Enter your password'),
});

type PasswordFormValues = z.infer<typeof passwordSchema>;

function sessionIcon(platform: string | null): keyof typeof Feather.glyphMap {
  const value = (platform ?? '').toLowerCase();
  if (value.includes('ios') || value.includes('android') || value.includes('mobile')) return 'smartphone';
  if (value.includes('mac') || value.includes('windows') || value.includes('linux')) return 'monitor';
  return 'globe';
}

function SessionRow({ session, isFirst }: { session: AccountSession; isFirst: boolean }) {
  const subtitle = [session.browser, session.platform, session.location].filter(Boolean).join(' • ') || '—';
  return (
    <View className={`flex-row items-center px-1 py-3 ${isFirst ? '' : 'border-t border-border'}`}>
      <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-surface-sunken">
        <Feather name={sessionIcon(session.platform)} size={18} color={COLORS.light.textSecondary} />
      </View>
      <View className="flex-1">
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <AppText variant="body-emphasis" numberOfLines={1}>
            {session.device ?? session.browser ?? 'Unknown device'}
          </AppText>
          {session.current ? (
            <AppText variant="label" className="text-accent-600 dark:text-accent-500">
              This device
            </AppText>
          ) : null}
        </View>
        <AppText variant="caption" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      <AppText variant="caption" className="ml-2 text-right">
        {formatDate(session.lastActiveAt)}{'\n'}
        {formatTime(session.lastActiveAt)}
      </AppText>
    </View>
  );
}

/**
 * Active sessions — DESIGN-SYSTEM.md §8.7. Reads `sessions[]` off the shared
 * `GET /account/profile` query. Per API-CONTRACT.md, `sessions` lists only
 * database-driver web sessions (empty array in dev/test config isn't an
 * error), and `current` is never `true` for a Bearer-token mobile request —
 * that's expected, not a bug. "Sign out everywhere else" is
 * password-confirmed (`POST /account/sessions/revoke-others`), captured via
 * a bottom sheet rather than a bare confirm dialog since a password is
 * required in the body.
 *
 * Shared across every portal — see `edit-profile-screen.tsx`'s note on why
 * this lives here rather than under `(student)/`.
 */
export function ActiveSessionsScreen() {
  const router = useRouter();
  const profile = useAccountProfileQuery();
  const revokeOthers = useRevokeOtherSessionsMutation();
  const [sheetVisible, setSheetVisible] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '' },
  });

  function openSheet() {
    reset({ password: '' });
    setSheetVisible(true);
  }

  const onConfirmRevoke = handleSubmit(async (values) => {
    try {
      const result = await revokeOthers.mutateAsync(values.password);
      setSheetVisible(false);
      showToast(
        result.revoked > 0
          ? `Signed out of ${result.revoked} other session${result.revoked === 1 ? '' : 's'}.`
          : 'No other sessions to sign out of.',
        'success',
      );
    } catch (error) {
      const normalized = error as NormalizedApiError;
      const fieldError = normalized.validation?.password?.[0];
      if (fieldError) {
        setError('password', { message: fieldError });
      } else {
        showToast(normalized.message, 'danger');
      }
    }
  });

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Active sessions" onBack={() => router.back()} />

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
        <>
          <ScrollView contentContainerStyle={{ padding: 20, flexGrow: 1 }}>
            {profile.data.sessions.length === 0 ? (
              <EmptyState
                icon="monitor"
                title="No session history"
                description="Session activity isn't tracked for this account right now."
              />
            ) : (
              <View className="rounded-md border border-border bg-surface px-4">
                {profile.data.sessions.map((session, index) => (
                  <SessionRow key={session.id} session={session} isFirst={index === 0} />
                ))}
              </View>
            )}
          </ScrollView>

          <View className="border-t border-border bg-surface px-5 py-4">
            <Button label="Sign out everywhere else" variant="destructive-outline" onPress={openSheet} />
          </View>
        </>
      )}

      <BottomSheet visible={sheetVisible} onClose={() => setSheetVisible(false)}>
        <AppText variant="heading" className="mb-1">
          Confirm your password
        </AppText>
        <AppText variant="body" className="mb-5 text-text-secondary">
          For your security, enter your password to sign out of every other session.
        </AppText>
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <InputField
              label="Password"
              secureTextEntry
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.password?.message}
              containerClassName="mb-5"
            />
          )}
        />
        <Button label="Sign out everywhere else" variant="destructive" onPress={onConfirmRevoke} loading={revokeOthers.isPending} />
      </BottomSheet>
    </View>
  );
}
