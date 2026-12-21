import { API_V1_URL } from '@/constants/config';

import type { ApiErrorPayload, NormalizedApiError } from './contracts';

// `session-store.ts` imports `apiFetch` from this file (login/hydrate need
// it), and this file needs the store's token + `signOut()`. A top-level
// `import { useSessionStore } from '@/lib/auth/session-store'` here would
// create a require cycle (already flagged by Metro's own warning) where
// whichever module finishes evaluating second can observe the other's
// exports as partially initialized — in practice this showed up as
// screens and `apiFetch` disagreeing about session status, which sent
// Expo Router's redirect effects into a fight and crashed with "Maximum
// update depth exceeded". A lazy `require()` inside the function bodies
// below defers resolution to call-time, after both modules have finished
// loading, which breaks the cycle without restructuring either file.
function getSessionStore(): typeof import('@/lib/auth/session-store').useSessionStore {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberate lazy require, see comment above
  return require('@/lib/auth/session-store').useSessionStore;
}

export type ApiFetchOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON-serializable body, or a `FormData` instance for multipart uploads. */
  body?: unknown;
  /**
   * Skip attaching the Bearer token. Per CODING-STANDARDS.md, only
   * `/auth/mobile-login`, `/auth/register`, `/auth/forgot-password`,
   * `/auth/reset-password`, and the public catalogue endpoints should ever
   * pass this.
   */
  skipAuth?: boolean;
  signal?: AbortSignal;
};

/** Exported for unit testing — CODING-STANDARDS.md flags this exact contract as high-value to cover, see __tests__/client.test.ts. */
export function normalizeErrorPayload(status: number, payload: unknown): NormalizedApiError {
  const parsed = (payload ?? {}) as Partial<ApiErrorPayload>;
  return {
    status,
    code: parsed.code ?? (status === 0 ? 'network_error' : 'unknown_error'),
    message: parsed.message ?? 'Something went wrong. Please try again.',
    requestId: parsed.request_id,
    validation: parsed.errors,
    retryable: status >= 500 || status === 0,
  };
}

export function normalizeNetworkFailure(): NormalizedApiError {
  return {
    status: 0,
    code: 'network_error',
    message: 'Unable to reach the server. Check your connection and try again.',
    retryable: true,
  };
}

/**
 * The one wrapper every request goes through — see CODING-STANDARDS.md's
 * "API client design pattern" section. No ad hoc `fetch()` calls anywhere
 * else in the app.
 *
 * `path` is relative to `/api/v1` (e.g. `/auth/me`, `/student/dashboard`).
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (!isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (!options.skipAuth) {
    const token = getSessionStore().getState().token;
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_V1_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: isFormData ? (options.body as FormData) : options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch {
    // Never reached the server at all (offline, DNS failure, timeout).
    throw normalizeNetworkFailure();
  }

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok) {
    const error = normalizeErrorPayload(response.status, json);
    // The ONLY place a 401 is handled — no individual screen/hook should
    // special-case it. The relevant portal layout's useRequirePortalRole()
    // guard reacts to the resulting status change and redirects to /login.
    if (response.status === 401 && !options.skipAuth) {
      getSessionStore().getState().signOut();
    }
    throw error;
  }

  return json as T;
}
