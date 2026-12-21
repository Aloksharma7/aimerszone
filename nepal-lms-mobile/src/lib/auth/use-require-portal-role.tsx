import type { Href } from 'expo-router';

import type { PortalKey } from './roles';
import { resolvePortalHomeRoute } from './roles';
import { useSessionStore } from './session-store';

// `super_admin` (RoleKey::SuperAdmin, nepal-lms-api) shares the admin portal
// rather than having a route of its own — mirrors the same normalization in
// `resolvePortalHomeRoute` so a super_admin account isn't treated as
// "wrong portal" and bounced out of `(admin)`.
function normalizedRoles(roles: string[]): string[] {
  return roles.map((role) => (role.toLowerCase() === 'super_admin' ? 'admin' : role.toLowerCase()));
}

/**
 * Navigation guard hook — call once from each portal group's root layout
 * (e.g. `src/app/(student)/_layout.tsx`), and render `<Redirect href={redirect} />`
 * when it comes back non-null instead of the portal's own `<Stack>`/`<Tabs>`.
 *
 * Deliberately declarative, not `useEffect` + imperative `router.replace()`:
 * an earlier version called `router.replace()` from an effect in the exact
 * same component that was also conditionally mounting a whole child
 * navigator (`<Stack>`) based on the same status change. That combination
 * raced React Navigation's own focus-propagation between the parent and the
 * newly-(un)mounting child navigator and crashed with "Maximum update depth
 * exceeded" right at the login-to-portal handoff. `src/app/index.tsx`'s own
 * `<Redirect>`-based version of this same kind of guard never had the
 * problem — Expo Router's own docs recommend exactly this declarative
 * pattern for auth redirects for that reason. Resolving to a route value
 * during render (not scheduling a side effect) lets Expo Router settle the
 * navigation state in the same commit instead of dispatching a second,
 * independent action afterward.
 */
export function useRequirePortalRole(portal: PortalKey): { isReady: boolean; redirect: Href | null } {
  const status = useSessionStore((state) => state.status);
  const roles = useSessionStore((state) => state.roles);
  const requiredAction = useSessionStore((state) => state.requiredAction);
  const portalHome = useSessionStore((state) => state.portalHome);

  if (status === 'idle' || status === 'authenticating') {
    // Still hydrating — root layout shows the splash; nothing to redirect to yet.
    return { isReady: false, redirect: null };
  }

  if (status === 'unauthenticated') {
    return { isReady: false, redirect: '/(auth)/login' as Href };
  }

  if (status === 'requires-action') {
    return {
      isReady: false,
      redirect: (requiredAction === 'verify_email' ? '/(auth)/verify-email-required' : '/(auth)/change-password-required') as Href,
    };
  }

  if (!normalizedRoles(roles).includes(portal)) {
    return { isReady: false, redirect: resolvePortalHomeRoute(portalHome, roles) as Href };
  }

  return { isReady: true, redirect: null };
}
