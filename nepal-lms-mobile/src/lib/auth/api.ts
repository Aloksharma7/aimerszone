import { apiFetch } from '@/lib/api/client';
import type { ApiAuthMeResponse, ApiLoginResponse } from '@/lib/data/api-dtos';

/**
 * Sent as `device_name` on every login — matches the literal example value
 * in API-CONTRACT.md (`"device_name": "string, e.g. \"mobile-app\""`).
 */
const DEVICE_NAME = 'mobile-app';

export function loginWithPassword(identifier: string, password: string) {
  return apiFetch<ApiLoginResponse>('/auth/mobile-login', {
    method: 'POST',
    skipAuth: true,
    body: { identifier, password, device_name: DEVICE_NAME },
  });
}

export type RegisterStudentInput = {
  name: string;
  mobile: string;
  email?: string | null;
  password: string;
  password_confirmation: string;
  preferred_language: 'en' | 'ne';
  terms_accepted: true;
  recording_policy_acknowledged: boolean;
};

/**
 * `POST /auth/register` only ever establishes a web cookie session — it
 * never issues a Sanctum token (a real, permanent backend quirk, not a bug
 * to route around — see API-CONTRACT.md). The only workable client-side
 * pattern: create the account, then immediately log in with the same
 * credentials to get a real Bearer token.
 */
export async function registerStudent(input: RegisterStudentInput) {
  await apiFetch<ApiAuthMeResponse>('/auth/register', {
    method: 'POST',
    skipAuth: true,
    body: input,
  });
  return loginWithPassword(input.mobile, input.password);
}

export function requestPasswordReset(identifier: string) {
  return apiFetch<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    skipAuth: true,
    body: { identifier },
  });
}

/** Called on every cold start (after reading the token from SecureStore) — see session-store.ts's hydrate(). */
export function fetchCurrentUser() {
  return apiFetch<ApiAuthMeResponse>('/auth/me');
}
