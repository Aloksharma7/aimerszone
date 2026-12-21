import { apiFetch } from '@/lib/api/client';

/**
 * `POST /account/device-tokens` — `updateOrCreate` semantics, safe to call
 * redundantly on every cold start (API-CONTRACT.md).
 *
 * NOT WIRED YET: this function is ready for the next phase to call once an
 * actual `expo-notifications` permission-request + token-fetch flow exists
 * in the root layout. Foundation-layer scope stopped short of requesting
 * notification permissions / registering a real device token — see
 * BUILD-LOG-PHASE1.md.
 */
export function registerDeviceToken(expoPushToken: string, platform?: 'ios' | 'android') {
  return apiFetch<{ data: { registered: true } }>('/account/device-tokens', {
    method: 'POST',
    body: { expo_push_token: expoPushToken, platform },
  });
}

/** Call on sign-out, fire-and-forget — must never block or delay sign-out. */
export function unregisterDeviceToken(expoPushToken: string) {
  return apiFetch<{ data: { removed: true } }>('/account/device-tokens', {
    method: 'DELETE',
    body: { expo_push_token: expoPushToken },
  });
}
