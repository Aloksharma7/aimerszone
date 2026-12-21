import { Redirect, Stack } from 'expo-router';

import { useThemeColors } from '@/hooks/use-theme-colors';
import { resolvePortalHomeRoute } from '@/lib/auth/roles';
import { useSessionStore } from '@/lib/auth/session-store';

// Declarative redirect, not useEffect + router.replace() — see
// use-require-portal-role.tsx's docblock for the "Maximum update depth
// exceeded" crash this shape avoids: this layout was previously calling
// router.replace() from an effect while a sibling portal layout was
// simultaneously (un)mounting its own <Stack> in reaction to the same
// status change, and the two fought over navigation state. Resolving the
// redirect during render instead lets Expo Router settle it in one commit.
export default function AuthLayout() {
  const status = useSessionStore((state) => state.status);
  const requiredAction = useSessionStore((state) => state.requiredAction);
  const roles = useSessionStore((state) => state.roles);
  const portalHome = useSessionStore((state) => state.portalHome);
  const { background } = useThemeColors();

  if (status === 'authenticated') {
    return <Redirect href={resolvePortalHomeRoute(portalHome, roles) as never} />;
  }

  if (status === 'requires-action') {
    return (
      <Redirect
        href={requiredAction === 'verify_email' ? '/(auth)/verify-email-required' : '/(auth)/change-password-required'}
      />
    );
  }

  return (
    // `contentStyle` sets the native-stack scene's own background — without
    // it, React Navigation defaults to white, which flashes visibly
    // (especially in dark mode) during back-navigation transitions.
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="change-password-required" />
      <Stack.Screen name="verify-email-required" />
    </Stack>
  );
}
