import { Redirect } from 'expo-router';

import { resolvePortalHomeRoute } from '@/lib/auth/roles';
import { useSessionStore } from '@/lib/auth/session-store';

/**
 * The bare "/" route. By the time this mounts, the root layout has already
 * waited for `hydrate()` to resolve (status is never `idle`/`authenticating`
 * here — see `src/app/_layout.tsx`), so this can redirect synchronously.
 */
export default function Index() {
  const status = useSessionStore((state) => state.status);
  const roles = useSessionStore((state) => state.roles);
  const portalHome = useSessionStore((state) => state.portalHome);
  const requiredAction = useSessionStore((state) => state.requiredAction);

  if (status === 'unauthenticated') {
    return <Redirect href="/(auth)/login" />;
  }

  if (status === 'requires-action') {
    return (
      <Redirect href={requiredAction === 'verify_email' ? '/(auth)/verify-email-required' : '/(auth)/change-password-required'} />
    );
  }

  return <Redirect href={resolvePortalHomeRoute(portalHome, roles) as never} />;
}
