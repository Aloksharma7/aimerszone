import { useMutation, useQuery } from '@tanstack/react-query';

import { resolveAssetUrl } from '@/lib/api/assets';
import type { NormalizedApiError } from '@/lib/api/contracts';
import {
  confirmTwoFactorSetup,
  removeAvatar,
  revokeOtherSessions,
  startTwoFactorSetup,
  updateAccountProfile,
  uploadAvatar,
  fetchAccountProfile,
  type UpdateProfilePayload,
} from '@/lib/data/account';
import { mapAccountProfile } from '@/lib/data/adapters';
import { queryClient } from '@/lib/query-client';
import type { AccountProfile } from '@/types/lms';

/**
 * Shared `GET /account/profile` query — `edit.tsx`, `change-password.tsx`
 * (implicitly, via the reused mutation pattern), `two-factor.tsx`, and
 * `sessions.tsx` all read this same cached query rather than each firing
 * their own request. Every mutation below that changes profile/session/2FA
 * state invalidates this key.
 */
export const accountQueryKeys = {
  profile: ['account', 'profile'] as const,
};

export function useAccountProfileQuery() {
  return useQuery<AccountProfile, NormalizedApiError>({
    queryKey: accountQueryKeys.profile,
    queryFn: async () => mapAccountProfile((await fetchAccountProfile()).data),
  });
}

function invalidateProfile() {
  return queryClient.invalidateQueries({ queryKey: accountQueryKeys.profile });
}

export function useUpdateProfileMutation() {
  return useMutation<AccountProfile, NormalizedApiError, UpdateProfilePayload>({
    mutationFn: async (payload) => mapAccountProfile((await updateAccountProfile(payload)).data),
    onSuccess: (profile) => {
      queryClient.setQueryData(accountQueryKeys.profile, profile);
    },
  });
}

export type AvatarUploadInput = { uri: string; fileName: string; mimeType: string };

export function useUploadAvatarMutation() {
  return useMutation<{ avatarUrl: string | undefined }, NormalizedApiError, AvatarUploadInput>({
    mutationFn: async ({ uri, fileName, mimeType }) => {
      const response = await uploadAvatar(uri, fileName, mimeType);
      return { avatarUrl: resolveAssetUrl(response.data.avatar_url) };
    },
    onSuccess: () => invalidateProfile(),
  });
}

export function useRemoveAvatarMutation() {
  return useMutation<void, NormalizedApiError, void>({
    mutationFn: async () => {
      await removeAvatar();
    },
    onSuccess: () => invalidateProfile(),
  });
}

export function useRevokeOtherSessionsMutation() {
  return useMutation<{ revoked: number }, NormalizedApiError, string>({
    mutationFn: async (password) => (await revokeOtherSessions(password)).data,
    onSuccess: () => invalidateProfile(),
  });
}

export function useStartTwoFactorSetupMutation() {
  return useMutation<{ secret: string; otpauthUrl: string }, NormalizedApiError, void>({
    mutationFn: async () => {
      const response = await startTwoFactorSetup();
      return { secret: response.data.secret, otpauthUrl: response.data.otpauth_url };
    },
  });
}

export function useConfirmTwoFactorSetupMutation() {
  return useMutation<{ recoveryCodes: string[] }, NormalizedApiError, string>({
    mutationFn: async (code) => {
      const response = await confirmTwoFactorSetup(code);
      return { recoveryCodes: response.data.recovery_codes };
    },
    onSuccess: () => invalidateProfile(),
  });
}
