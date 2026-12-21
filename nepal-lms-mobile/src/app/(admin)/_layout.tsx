import { Redirect, Stack } from 'expo-router';

import { useThemeColors } from '@/hooks/use-theme-colors';
import { useRequirePortalRole } from '@/lib/auth/use-require-portal-role';

/**
 * Admin portal — out of scope for this rebuild phase. Kept as its own
 * top-level route group rather than nested under Staff's, per
 * TECH-STACK.md's "Route-group structure decision carried over
 * deliberately" note.
 */
export default function AdminLayout() {
  const { isReady, redirect } = useRequirePortalRole('admin');
  const { background } = useThemeColors();
  if (redirect) return <Redirect href={redirect} />;
  if (!isReady) return null;
  // `contentStyle` sets the native-stack scene's own background — without
  // it, React Navigation defaults to white behind every screen, which
  // flashes visibly (especially in dark mode) during the back-navigation
  // transition, before the screen's own themed content paints over it.
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }} />;
}
