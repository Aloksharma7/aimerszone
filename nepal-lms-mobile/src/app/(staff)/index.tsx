import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { HomeAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE } from '@/components/payments/payment-card';
import { PortalMenu } from '@/components/navigation/portal-menu';
import { COLORS } from '@/constants/theme';
import { useStaffDashboardQuery } from '@/hooks/use-staff-dashboard';
import { useSessionStore } from '@/lib/auth/session-store';
import { formatDate, formatNpr } from '@/lib/data/format';
import { usePortalMenuStore } from '@/lib/ui/menu-store';

const STAFF_MENU_ITEMS = [
  { label: 'Students', icon: 'users' as const, href: '/(staff)/students' },
  { label: 'Enrollments', icon: 'clipboard' as const, href: '/(staff)/enrollments' },
  { label: 'Payment submissions', icon: 'credit-card' as const, href: '/(staff)/payment-submissions' },
  { label: 'Payment review', icon: 'check-circle' as const, href: '/(staff)/accounting/payments' },
  { label: 'Adjustments', icon: 'percent' as const, href: '/(staff)/accounting/adjustments' },
  { label: 'Refunds', icon: 'rotate-ccw' as const, href: '/(staff)/accounting/refunds' },
  { label: 'Receipts', icon: 'file-text' as const, href: '/(staff)/accounting/receipts' },
  { label: 'Support inbox', icon: 'inbox' as const, href: '/(staff)/support' },
  { label: 'Profile & Security', icon: 'user' as const, href: '/(staff)/profile' },
];

/**
 * Staff (enrollment officer) Dashboard — there is no `Staff\DashboardController`
 * on the backend (confirmed against `routes/api.php`), so this is composed
 * client-side from `GET /staff/students` and `GET /staff/payment-submissions`
 * (see `useStaffDashboardQuery`), same approach the real web app's staff
 * dashboard takes. Built to the same visual convention as the Teacher
 * Dashboard (`(teacher)/index.tsx`): home header, one hero slot, quick
 * actions, then list sections.
 *
 * No tab bar exists for this portal yet — the header's menu icon is the
 * only way to reach Enrollments/Payment submissions/Profile from here,
 * same pattern as Teacher's `HomeAppBar` usage.
 */
export default function StaffDashboardScreen() {
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const dashboard = useStaffDashboardQuery();
  const openMenu = usePortalMenuStore((state) => state.open);

  const firstName = user?.name?.split(' ')[0] ?? 'there';

  return (
    <View className="flex-1 bg-background">
      <HomeAppBar
        eyebrow="STAFF PORTAL"
        greeting={`Hi, ${firstName}`}
        // No tab bar exists for this portal — the bell icon is a fast path
        // into Payment submissions, on top of the hero card and
        // quick-action row below; the menu icon now opens `PortalMenu`
        // (Students/Enrollments/Payment submissions/Profile & Security)
        // rather than jumping straight to one screen. Bare folder path,
        // never an explicit "/index" suffix — confirmed against this
        // project's working Student/Teacher portals. The `as never` cast
        // is needed only because `.expo/types/router.d.ts` hasn't
        // regenerated for these brand new routes in this environment.
        onPressBell={() => router.push('/(staff)/payment-submissions' as never)}
        onPressMenu={openMenu}
      />
      <PortalMenu portalLabel="STAFF PORTAL" items={STAFF_MENU_ITEMS} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}
        refreshControl={
          <RefreshControl refreshing={dashboard.isRefetching} onRefresh={() => dashboard.refetch()} tintColor={COLORS.accent[600]} />
        }
      >
        {dashboard.isPending ? (
          <View style={{ gap: 16 }}>
            <SkeletonBlock width="100%" height={96} radius={22} />
            <SkeletonBlock width="100%" height={64} radius={16} />
            <SkeletonBlock width="100%" height={200} radius={16} />
          </View>
        ) : dashboard.isError ? (
          <Card variant="hero">
            <AppText variant="body" className="text-danger-700 dark:text-danger-500">
              {dashboard.error.message}
            </AppText>
            <Button label="Try again" onPress={() => dashboard.refetch()} variant="secondary" className="mt-4" fullWidth={false} />
          </Card>
        ) : (
          <>
            {/* --- Hero: total students --- */}
            <Card variant="hero" onPress={() => router.push('/(staff)/students' as never)}>
              <AppText variant="caption">Total students</AppText>
              <AppText variant="display" numeric>
                {dashboard.data.totalStudents}
              </AppText>
              <AppText variant="body" className="mt-1 text-text-secondary">
                Search, onboard, and enroll students from here.
              </AppText>
            </Card>

            {/* --- Quick actions --- */}
            <View className="flex-row" style={{ gap: 12 }}>
              <Pressable
                onPress={() => router.push('/(staff)/students/new' as never)}
                className="flex-1 items-center rounded-md border border-border bg-surface px-3 py-4 active:bg-surface-sunken"
              >
                <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                  New student
                </AppText>
                <AppText variant="caption" className="mt-1 text-center">
                  Onboard a walk-in
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(staff)/payment-submissions' as never)}
                className="flex-1 items-center rounded-md border border-border bg-surface px-3 py-4 active:bg-surface-sunken"
              >
                <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                  Payments
                </AppText>
                <AppText variant="caption" className="mt-1 text-center">
                  Captured submissions
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(staff)/enrollments' as never)}
                className="flex-1 items-center rounded-md border border-border bg-surface px-3 py-4 active:bg-surface-sunken"
              >
                <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                  Enrollments
                </AppText>
                <AppText variant="caption" className="mt-1 text-center">
                  All seats
                </AppText>
              </Pressable>
            </View>

            {/* --- Accounting: payment review, adjustments & refunds (payments.review/adjust/refund, distinct from the payment-capture flow above) --- */}
            <InsetGroup>
              <ListRow
                title="Payment review"
                subtitle="Approve, reject, or flag submitted payments"
                leading={<Feather name="check-circle" size={20} color={COLORS.accent[600]} />}
                onPress={() => router.push('/(staff)/accounting/payments' as never)}
              />
              <ListRow
                title="Adjustments"
                subtitle="Discounts, waivers, penalties, and corrections"
                leading={<Feather name="percent" size={20} color={COLORS.accent[600]} />}
                onPress={() => router.push('/(staff)/accounting/adjustments' as never)}
              />
              <ListRow
                title="Refunds"
                subtitle="Request and complete refunds on approved payments"
                leading={<Feather name="rotate-ccw" size={20} color={COLORS.accent[600]} />}
                onPress={() => router.push('/(staff)/accounting/refunds' as never)}
              />
              <ListRow
                title="Receipts"
                subtitle="Every receipt issued institution-wide"
                leading={<Feather name="file-text" size={20} color={COLORS.accent[600]} />}
                onPress={() => router.push('/(staff)/accounting/receipts' as never)}
              />
            </InsetGroup>

            {/* --- Support: ticket inbox (support.view/manage, a separate route group from Accounting) --- */}
            <InsetGroup>
              <ListRow
                title="Support inbox"
                subtitle="Answer, assign, and resolve student tickets"
                leading={<Feather name="inbox" size={20} color={COLORS.accent[600]} />}
                onPress={() => router.push('/(staff)/support' as never)}
              />
            </InsetGroup>

            {/* --- Recent students --- */}
            <View>
              <View className="mb-3 flex-row items-center justify-between">
                <AppText variant="heading">Recent students</AppText>
                {dashboard.data.recentStudents.length > 0 ? (
                  <Pressable onPress={() => router.push('/(staff)/students' as never)} hitSlop={8}>
                    <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                      View all
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
              {dashboard.data.recentStudents.length === 0 ? (
                <EmptyState
                  icon="users"
                  title="No students yet"
                  description="Students you onboard will show up here."
                  action={{ label: 'New student', onPress: () => router.push('/(staff)/students/new' as never) }}
                />
              ) : (
                <InsetGroup>
                  {dashboard.data.recentStudents.map((student) => (
                    <ListRow
                      key={student.id}
                      title={student.name}
                      subtitle={student.currentCourseTitle ?? student.mobile}
                      onPress={() => router.push(`/(staff)/students/${student.id}` as never)}
                    />
                  ))}
                </InsetGroup>
              )}
            </View>

            {/* --- Payments staff have captured --- */}
            <View>
              <View className="mb-3 flex-row items-center justify-between">
                <AppText variant="heading">Captured payments</AppText>
                {dashboard.data.recentPaymentSubmissions.length > 0 ? (
                  <Pressable onPress={() => router.push('/(staff)/payment-submissions' as never)} hitSlop={8}>
                    <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                      View all
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
              {dashboard.data.recentPaymentSubmissions.length === 0 ? (
                <EmptyState icon="credit-card" title="No captured payments" description="Payments you record at the counter will show up here." />
              ) : (
                <View style={{ gap: 12 }}>
                  {dashboard.data.recentPaymentSubmissions.map((payment) => (
                    <Card
                      key={payment.id}
                      variant="standard"
                      onPress={() => router.push(`/(staff)/payment-submissions/${payment.id}` as never)}
                    >
                      <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                        <View className="flex-1">
                          <AppText variant="body-emphasis" numberOfLines={1}>
                            {payment.studentName ?? 'Student'}
                          </AppText>
                          <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                            {[payment.courseTitle, payment.batchTitle].filter(Boolean).join(' • ')}
                          </AppText>
                        </View>
                        <StatusPill label={PAYMENT_STATUS_LABEL[payment.status]} tone={PAYMENT_STATUS_TONE[payment.status]} />
                      </View>
                      <View className="mt-2 flex-row items-center justify-between">
                        <AppText variant="body-emphasis" numeric>
                          {formatNpr(payment.submittedAmountNpr)}
                        </AppText>
                        <AppText variant="caption" numeric>
                          {formatDate(payment.submittedAt)}
                        </AppText>
                      </View>
                    </Card>
                  ))}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
