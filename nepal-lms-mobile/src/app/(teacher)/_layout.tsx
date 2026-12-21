import { Redirect, Stack } from 'expo-router';

import { useThemeColors } from '@/hooks/use-theme-colors';
import { useRequirePortalRole } from '@/lib/auth/use-require-portal-role';

/**
 * Teacher portal. Dashboard and Announcements are real, wired screens
 * (`index.tsx`, `announcements/*`); Profile & Security reuses the same
 * shared, portal-agnostic components as `(student)/profile/*` (see
 * `src/components/account/*-screen.tsx`). No tab bar yet — the dashboard's
 * header icons are the only navigation into the other screens, same as
 * how the Student portal reaches Notifications/Support off its own
 * header rather than a tab.
 */
export default function TeacherLayout() {
  const { isReady, redirect } = useRequirePortalRole('teacher');
  const { background } = useThemeColors();
  if (redirect) return <Redirect href={redirect} />;
  if (!isReady) return null;
  // `contentStyle` sets the native-stack scene's own background — without
  // it, React Navigation defaults to white, which flashes visibly
  // (especially in dark mode) during back-navigation transitions.
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }} />;
}
