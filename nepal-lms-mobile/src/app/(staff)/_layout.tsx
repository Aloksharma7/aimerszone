import { Redirect, Stack } from 'expo-router';

import { useThemeColors } from '@/hooks/use-theme-colors';
import { useRequirePortalRole } from '@/lib/auth/use-require-portal-role';

/**
 * Staff (enrollment-office) portal. Dashboard, Students, Enrollments, the
 * enroll/payment-submission flow, and the Accounting area — payment review
 * (`accounting/payments`, `payments.review`-gated), Adjustments
 * (`accounting/adjustments`, `payments.adjust`-gated), Refunds
 * (`accounting/refunds`, `payments.refund`-gated) and Receipts
 * (`accounting/receipts`, `receipts.view`-gated) — are real, wired screens.
 * `support/*` is a separate ticket-inbox feature (`support.view`/
 * `support.manage`-gated), its own route group, not nested under
 * Accounting. Course creation is a different scope/permission split and
 * not built here yet. No tab bar exists — the Dashboard's header icons plus
 * its own quick-action cards are the only navigation into the other
 * screens, same pattern as `(teacher)/_layout.tsx`.
 */
export default function StaffLayout() {
  const { isReady, redirect } = useRequirePortalRole('staff');
  const { background } = useThemeColors();
  if (redirect) return <Redirect href={redirect} />;
  if (!isReady) return null;
  // `contentStyle` sets the native-stack scene's own background — without
  // it, React Navigation defaults to white, which flashes visibly
  // (especially in dark mode) during back-navigation transitions.
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }} />;
}
