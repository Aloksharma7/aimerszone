import { create } from 'zustand';

import { apiFetch } from '@/lib/api/client';
import { mapAuthSessionInfo } from '@/lib/data/adapters';
import type { ApiAuthMeData, ApiAuthMeResponse } from '@/lib/data/api-dtos';
import type { AuthUser, RequiredAction } from '@/types/lms';

import { clearStoredToken, getStoredToken, setStoredToken } from './secure-token';

export type SessionStatus =
  | 'idle' // not yet hydrated from SecureStore
  | 'authenticating' // /auth/me in flight during cold-start hydration
  | 'authenticated'
  | 'unauthenticated'
  | 'requires-action'; // logged in, but must resolve change_password/verify_email first

type SessionState = {
  status: SessionStatus;
  token: string | null;
  user: AuthUser | null;
  roles: string[];
  permissions: string[];
  requiredAction: RequiredAction;
  portalHome: string | null;

  /** Cold-start: read token from SecureStore, then re-fetch /auth/me (never trust a cached user). */
  hydrate: () => Promise<void>;
  /** Called after a successful login/register exchange with a real token. */
  applySignIn: (token: string, data: ApiAuthMeData) => Promise<void>;
  /** Re-applies the latest /auth/me shape without touching the token (e.g. after resolving a required action). */
  applySessionInfo: (data: ApiAuthMeData) => void;
  signOut: () => void;
};

const initialFields = {
  status: 'idle' as SessionStatus,
  token: null as string | null,
  user: null as AuthUser | null,
  roles: [] as string[],
  permissions: [] as string[],
  requiredAction: null as RequiredAction,
  portalHome: null as string | null,
};

function statusForRequiredAction(requiredAction: RequiredAction): SessionStatus {
  // two_factor_challenge never reaches here with a token (see lib/auth/api.ts) —
  // only change_password/verify_email can gate an otherwise-successful login.
  return requiredAction === 'change_password' || requiredAction === 'verify_email' ? 'requires-action' : 'authenticated';
}

export const useSessionStore = create<SessionState>((set, get) => ({
  ...initialFields,

  hydrate: async () => {
    const token = await getStoredToken();
    if (!token) {
      set({ status: 'unauthenticated' });
      return;
    }
    set({ token, status: 'authenticating' });
    try {
      // The user profile is never persisted locally — always re-fetch on
      // cold start so a role/permission change made elsewhere takes effect
      // immediately (CODING-STANDARDS.md's state-management rules).
      const response = await apiFetch<ApiAuthMeResponse>('/auth/me');
      const info = mapAuthSessionInfo(response.data);
      set({
        user: info.user,
        roles: info.roles,
        permissions: info.permissions,
        requiredAction: info.requiredAction,
        portalHome: info.portalHome,
        status: statusForRequiredAction(info.requiredAction),
      });
    } catch {
      // A 401 here already triggers signOut() via apiFetch's global handler;
      // any other failure (network) also falls back to unauthenticated
      // rather than leaving the app stuck on a loading screen.
      if (get().status !== 'unauthenticated') {
        set({ status: 'unauthenticated', token: null });
      }
    }
  },

  applySignIn: async (token, data) => {
    await setStoredToken(token);
    const info = mapAuthSessionInfo(data);
    set({
      token,
      user: info.user,
      roles: info.roles,
      permissions: info.permissions,
      requiredAction: info.requiredAction,
      portalHome: info.portalHome,
      status: statusForRequiredAction(info.requiredAction),
    });
  },

  applySessionInfo: (data) => {
    const info = mapAuthSessionInfo(data);
    set({
      user: info.user,
      roles: info.roles,
      permissions: info.permissions,
      requiredAction: info.requiredAction,
      portalHome: info.portalHome,
      status: statusForRequiredAction(info.requiredAction),
    });
  },

  signOut: () => {
    const wasSignedIn = get().status !== 'unauthenticated' && get().status !== 'idle';
    if (wasSignedIn) {
      // Fix for the known gap in API-CONTRACT.md's "Known gaps" section:
      // the old app never revoked the token server-side. Fire-and-forget —
      // must never block sign-out on this round trip — but it must
      // actually fire, called here while the token is still readable by
      // apiFetch (state clears synchronously right after this call starts).
      apiFetch('/auth/mobile-logout', { method: 'POST' }).catch(() => {});
    }
    set({ ...initialFields, status: 'unauthenticated' });
    clearStoredToken().catch(() => {});
  },
}));
