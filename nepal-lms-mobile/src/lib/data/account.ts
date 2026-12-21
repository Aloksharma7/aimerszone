/**
 * `/api/v1/account/*` — role-agnostic, shared across all 4 portals. See
 * `src/hooks/use-account.ts` for the TanStack Query wrappers around these.
 */
import { apiFetch } from '@/lib/api/client';

import type {
  ApiAccountProfileResponse,
  ApiAvatarUploadResponse,
  ApiRevokeSessionsResponse,
  ApiTwoFactorSetupConfirmResponse,
  ApiTwoFactorSetupStartResponse,
} from './api-dtos';

export function changePassword(currentPassword: string, password: string, passwordConfirmation: string) {
  return apiFetch<{ message: string }>('/account/password', {
    method: 'PUT',
    body: {
      current_password: currentPassword,
      password,
      password_confirmation: passwordConfirmation,
    },
  });
}

export function fetchAccountProfile() {
  return apiFetch<ApiAccountProfileResponse>('/account/profile');
}

export type UpdateProfilePayload = Partial<{
  name: string;
  email: string | null;
  mobile: string | null;
  locale: 'en' | 'ne';
}>;

export function updateAccountProfile(payload: UpdateProfilePayload) {
  return apiFetch<ApiAccountProfileResponse>('/account/profile', {
    method: 'PATCH',
    body: payload,
  });
}

/**
 * multipart/form-data upload — `uri`/`fileName`/`mimeType` come straight off
 * an `expo-image-picker` asset. React Native's `fetch` accepts this
 * `{ uri, name, type }` shape as a `FormData` part directly; it should never
 * be JSON-stringified (see `apiFetch`'s `isFormData` branch, which skips the
 * `Content-Type: application/json` header for a `FormData` body).
 */
export function uploadAvatar(uri: string, fileName: string, mimeType: string) {
  const form = new FormData();
  form.append('avatar', { uri, name: fileName, type: mimeType } as unknown as Blob);
  return apiFetch<ApiAvatarUploadResponse>('/account/avatar', {
    method: 'POST',
    body: form,
  });
}

export function removeAvatar() {
  return apiFetch<{ message: string }>('/account/avatar', { method: 'DELETE' });
}

export function revokeOtherSessions(password: string) {
  return apiFetch<ApiRevokeSessionsResponse>('/account/sessions/revoke-others', {
    method: 'POST',
    body: { password },
  });
}

/** Step 1 — no `code` in the body. Starts (or restarts) a pending TOTP secret, cached server-side for 10 minutes. */
export function startTwoFactorSetup() {
  return apiFetch<ApiTwoFactorSetupStartResponse>('/account/two-factor/setup', {
    method: 'POST',
    body: {},
  });
}

/** Step 2 — confirms the pending secret. `409 no_pending_setup` means the 10-minute window lapsed; callers should restart from step 1, not show a generic error. */
export function confirmTwoFactorSetup(code: string) {
  return apiFetch<ApiTwoFactorSetupConfirmResponse>('/account/two-factor/setup', {
    method: 'POST',
    body: { code },
  });
}
