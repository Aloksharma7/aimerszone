import { Redirect, Stack } from 'expo-router';

import { useThemeColors } from '@/hooks/use-theme-colors';
import { useRequirePortalRole } from '@/lib/auth/use-require-portal-role';

export default function StudentLayout() {
  const { isReady, redirect } = useRequirePortalRole('student');
  const { background } = useThemeColors();

  // Declarative redirect (see use-require-portal-role.tsx's docblock for why
  // this isn't an imperative router.replace() in a useEffect) — covers
  // unauthenticated, a pending required action, or the wrong role. Render
  // nothing until confirmed ready, so a wrong-role user never sees a flash
  // of student content.
  if (redirect) return <Redirect href={redirect} />;
  if (!isReady) return null;

  return (
    // `contentStyle` sets the native-stack scene's own background — without
    // it, React Navigation defaults to white, which flashes visibly
    // (especially in dark mode) during back-navigation transitions.
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="course/[enrollmentId]" />
      <Stack.Screen name="catalogue/index" />
      <Stack.Screen name="notifications/index" />
      <Stack.Screen name="receipts/index" />
      <Stack.Screen name="receipts/[receiptId]" />
      <Stack.Screen name="profile/edit" />
      <Stack.Screen name="profile/change-password" />
      <Stack.Screen name="profile/two-factor" />
      <Stack.Screen name="profile/sessions" />
      <Stack.Screen name="support/index" />
      <Stack.Screen name="support/new-ticket" />
    </Stack>
  );
}
