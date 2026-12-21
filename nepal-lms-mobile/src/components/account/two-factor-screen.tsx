import { zodResolver } from '@hookform/resolvers/zod';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Linking, Pressable, ScrollView, Switch, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { InsetGroup } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { AppText } from '@/components/ui/text';
import { Banner, showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import {
  useAccountProfileQuery,
  useConfirmTwoFactorSetupMutation,
  useStartTwoFactorSetupMutation,
} from '@/hooks/use-account';
import type { NormalizedApiError } from '@/lib/api/contracts';

const codeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

type CodeFormValues = z.infer<typeof codeSchema>;

type SetupInfo = { secret: string; otpauthUrl: string };

/**
 * Two-factor authentication — DESIGN-SYSTEM.md §8.7. No QR-rendering library
 * is in the approved stack, so setup is manual-key entry + an "Open in
 * authenticator app" deep link built from `otpauth_url`, not a rendered QR
 * code — the same information, one tap away from an installed authenticator
 * app instead of a camera scan.
 *
 * Shared across every portal — see `edit-profile-screen.tsx`'s note on why
 * this lives here rather than under `(student)/`.
 */
export function TwoFactorScreen() {
  const router = useRouter();
  const profile = useAccountProfileQuery();
  const startSetup = useStartTwoFactorSetupMutation();
  const confirmSetup = useConfirmTwoFactorSetupMutation();

  const [setupInfo, setSetupInfo] = useState<SetupInfo | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [copied, setCopied] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    reset: resetCodeForm,
    formState: { errors },
  } = useForm<CodeFormValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  });

  async function handleStartSetup() {
    try {
      const info = await startSetup.mutateAsync();
      setSetupInfo(info);
      resetCodeForm({ code: '' });
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    }
  }

  function handleCancelSetup() {
    setSetupInfo(null);
    resetCodeForm({ code: '' });
  }

  async function handleCopySecret() {
    if (!setupInfo) return;
    await Clipboard.setStringAsync(setupInfo.secret);
    setCopied(true);
    showToast('Setup key copied.', 'success');
  }

  async function handleOpenAuthenticator() {
    if (!setupInfo) return;
    try {
      await Linking.openURL(setupInfo.otpauthUrl);
    } catch {
      showToast('No authenticator app found. Enter the key manually instead.', 'info');
    }
  }

  const onSubmitCode = handleSubmit(async (values) => {
    if (!setupInfo) return;
    try {
      const result = await confirmSetup.mutateAsync(values.code);
      setRecoveryCodes(result.recoveryCodes);
      setSetupInfo(null);
    } catch (error) {
      const normalized = error as NormalizedApiError;
      if (normalized.code === 'no_pending_setup') {
        showToast('Your setup code expired. Generating a new one…', 'info');
        try {
          const restarted = await startSetup.mutateAsync();
          setSetupInfo(restarted);
          resetCodeForm({ code: '' });
        } catch {
          setSetupInfo(null);
          showToast('Unable to restart setup. Please try again.', 'danger');
        }
        return;
      }
      const fieldError = normalized.validation?.code?.[0];
      if (fieldError) {
        setError('code', { message: fieldError });
      } else {
        showToast(normalized.message, 'danger');
      }
    }
  });

  async function handleCopyAllRecoveryCodes() {
    if (!recoveryCodes) return;
    await Clipboard.setStringAsync(recoveryCodes.join('\n'));
    showToast('Recovery codes copied.', 'success');
  }

  function handleFinishRecoveryAcknowledgement() {
    setRecoveryCodes(null);
    setAcknowledged(false);
    setCopied(false);
    showToast('Two-factor authentication is on.', 'success');
    router.back();
  }

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Two-factor authentication" onBack={() => router.back()} />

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
      ) : recoveryCodes ? (
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <View className="items-center pb-4">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-success-100 dark:bg-success-500/[0.12]">
              <Feather name="shield" size={30} color={COLORS.success[600]} />
            </View>
            <AppText variant="heading-lg" className="mt-3 text-center">
              Save your recovery codes
            </AppText>
            <AppText variant="body" className="mt-1 text-center text-text-secondary">
              Each code can be used once to sign in if you lose access to your authenticator app. They won&apos;t be shown
              again.
            </AppText>
          </View>

          <View className="rounded-md border border-border bg-surface-sunken p-4">
            {recoveryCodes.map((code) => (
              <AppText key={code} variant="body-emphasis" numeric className="py-1 text-center">
                {code}
              </AppText>
            ))}
          </View>

          <Pressable onPress={handleCopyAllRecoveryCodes} className="mt-4 flex-row items-center justify-center">
            <Feather name="copy" size={16} color={COLORS.accent[600]} />
            <AppText variant="label" className="ml-2 text-accent-600 dark:text-accent-500">
              Copy all codes
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => setAcknowledged((value) => !value)}
            className="mt-6 flex-row items-start"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acknowledged }}
          >
            <View
              className={`mt-0.5 h-5 w-5 items-center justify-center rounded-xs border-[1.5px] ${
                acknowledged ? 'border-accent-600 bg-accent-600 dark:border-accent-500 dark:bg-accent-500' : 'border-border-strong'
              }`}
            >
              {acknowledged ? <Feather name="check" size={13} color={COLORS.light.textOnAccent} /> : null}
            </View>
            <AppText variant="body" className="ml-3 flex-1">
              I&apos;ve saved these recovery codes in a safe place.
            </AppText>
          </Pressable>

          <Button
            label="Done"
            onPress={handleFinishRecoveryAcknowledgement}
            disabled={!acknowledged}
            className="mt-6"
          />
        </ScrollView>
      ) : setupInfo ? (
        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          <AppText variant="heading" className="mb-1">
            Set up your authenticator
          </AppText>
          <AppText variant="body" className="mb-5 text-text-secondary">
            Enter this key manually in your authenticator app (Google Authenticator, Authy, etc.), or open the app
            directly.
          </AppText>

          <View className="rounded-md border border-border bg-surface-sunken p-4">
            <AppText variant="caption" className="mb-1">
              Manual setup key
            </AppText>
            <AppText variant="body-emphasis" numeric className="tracking-widest">
              {setupInfo.secret}
            </AppText>
          </View>
          <Pressable onPress={handleCopySecret} className="mb-5 mt-2 flex-row items-center">
            <Feather name={copied ? 'check' : 'copy'} size={15} color={COLORS.accent[600]} />
            <AppText variant="label" className="ml-2 text-accent-600 dark:text-accent-500">
              {copied ? 'Copied' : 'Copy key'}
            </AppText>
          </Pressable>

          <Button
            label="Open in authenticator app"
            onPress={handleOpenAuthenticator}
            variant="secondary"
            leadingIcon="external-link"
            className="mb-6"
          />

          <Controller
            control={control}
            name="code"
            render={({ field }) => (
              <InputField
                label="6-digit code"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                keyboardType="number-pad"
                maxLength={6}
                error={errors.code?.message}
                containerClassName="mb-6"
              />
            )}
          />

          <Button label="Confirm" onPress={onSubmitCode} loading={confirmSetup.isPending} className="mb-3" />
          <Button label="Cancel" onPress={handleCancelSetup} variant="secondary" />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          {profile.data.twoFactorRequired && !profile.data.twoFactorEnabled ? (
            <Banner
              message="Your account requires two-factor authentication. Please complete setup below."
              tone="warning"
              className="mb-4"
            />
          ) : null}

          <InsetGroup>
            <ListRow
              title="Two-factor authentication"
              subtitle={profile.data.twoFactorEnabled ? 'Enabled' : 'Adds an extra step when signing in'}
              trailing={
                <Switch
                  value={profile.data.twoFactorEnabled}
                  disabled={profile.data.twoFactorEnabled || startSetup.isPending}
                  onValueChange={(value) => {
                    if (value) handleStartSetup();
                  }}
                  trackColor={{ true: COLORS.accent[600], false: COLORS.light.borderStrong }}
                />
              }
            />
          </InsetGroup>

          {profile.data.twoFactorEnabled ? (
            <AppText variant="caption" className="mt-3 text-text-secondary">
              Two-factor authentication is on for your account. Contact support if you need to turn it off.
            </AppText>
          ) : null}

          {startSetup.isPending ? (
            <View className="mt-6 items-center">
              <ActivityIndicator color={COLORS.accent[600]} />
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}
