import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { HomeAppBar } from '@/components/ui/app-bar';
import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { ProgressBar } from '@/components/courses/progress-bar';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { PortalMenu } from '@/components/navigation/portal-menu';
import { COLORS } from '@/constants/theme';
import { useAdminDashboardQuery } from '@/hooks/use-admin-dashboard';
import { useSessionStore } from '@/lib/auth/session-store';
import { formatDate, formatNpr } from '@/lib/data/format';
import { usePortalMenuStore } from '@/lib/ui/menu-store';
import type { AdminAttentionTone } from '@/types/lms';

const ADMIN_MENU_ITEMS = [
  { label: 'Users', icon: 'users' as const, href: '/(admin)/users' },
  { label: 'Courses', icon: 'book-open' as const, href: '/(admin)/courses' },
  { label: 'Categories', icon: 'grid' as const, href: '/(admin)/categories' },
  { label: 'Batches', icon: 'layers' as const, href: '/(admin)/batches' },
  { label: 'Classes', icon: 'calendar' as const, href: '/(admin)/classes' },
  { label: 'Announcements', icon: 'bell' as const, href: '/(admin)/announcements' },
  { label: 'FAQs', icon: 'help-circle' as const, href: '/(admin)/faqs' },
  { label: 'Audit Log', icon: 'shield' as const, href: '/(admin)/audit-log' },
  { label: 'Reports', icon: 'bar-chart-2' as const, href: '/(admin)/reports' },
  { label: 'Profile & Security', icon: 'user' as const, href: '/(admin)/profile' },
];

/**
 * Admin Dashboard — `GET /admin/dashboard`
 * (`Admin\DashboardController::__invoke()`), verified directly against the
 * backend controller (no API-CONTRACT.md/DESIGN-SYSTEM.md entry exists for
 * this portal yet). Built to the same 8-block visual convention as the
 * Teacher/Staff dashboards: home header, one hero slot, a quick-action row,
 * then list sections — metrics grid, attention/follow-ups, service health,
 * the go-live readiness checklist, and recent activity.
 *
 * No tab bar exists for this portal yet, and Dashboard/Users/Categories/
 * Courses/Batches/Classes/Announcements/FAQs/Audit Log/Reports are in scope
 * for this build (Integrations/Settings/Roles remain separate future
 * work), so the header's two icons plus a quick-action row are the only
 * way to reach Users, Courses, Categories, Batches, Classes,
 * Announcements, FAQs, Audit Log, Reports, and Profile from here — same
 * pattern Staff's dashboard uses for its own out-of-scope-tab-bar
 * situation. Classes
 * reuses the Teacher portal's own screens wholesale rather than getting
 * Admin-specific ones — see `(admin)/classes/index.tsx`.
 */
export default function AdminDashboardScreen() {
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const dashboard = useAdminDashboardQuery();
  const openMenu = usePortalMenuStore((state) => state.open);

  const firstName = user?.name?.split(' ')[0] ?? 'there';

  return (
    <View className="flex-1 bg-background">
      <HomeAppBar
        eyebrow="ADMIN PORTAL"
        greeting={`Hi, ${firstName}`}
        // The menu icon opens `PortalMenu` (Users/Categories/Profile &
        // Security) instead of jumping straight to Users. Bare folder
        // path, never an explicit "/index" suffix — confirmed against this
        // project's working Student/Teacher/Staff portals. The `as never`
        // cast is needed only because `.expo/types/router.d.ts` hasn't
        // regenerated for these brand new routes in this environment.
        onPressMenu={openMenu}
        onPressBell={() => router.push('/(admin)/categories' as never)}
        hasUnread={Boolean(dashboard.data && dashboard.data.attention.length > 0)}
      />
      <PortalMenu portalLabel="ADMIN PORTAL" items={ADMIN_MENU_ITEMS} />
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
            {/* --- Hero: active students --- */}
            <Card variant="hero" onPress={() => router.push('/(admin)/users?role=student' as never)}>
              <AppText variant="caption">Active students</AppText>
              <AppText variant="display" numeric>
                {dashboard.data.metrics.activeStudents}
              </AppText>
              <AppText variant="body" className="mt-1 text-text-secondary">
                Manage every account from Users.
              </AppText>
            </Card>

            {/* --- Quick actions --- */}
            <View className="flex-row flex-wrap" style={{ gap: 12 }}>
              <QuickAction label="Users" detail="Accounts" onPress={() => router.push('/(admin)/users' as never)} />
              <QuickAction label="Courses" detail="Catalogue" onPress={() => router.push('/(admin)/courses' as never)} />
              <QuickAction label="Categories" detail="Groups" onPress={() => router.push('/(admin)/categories' as never)} />
              <QuickAction label="Batches" detail="Scheduling" onPress={() => router.push('/(admin)/batches' as never)} />
              <QuickAction label="Classes" detail="Sessions" onPress={() => router.push('/(admin)/classes' as never)} />
              <QuickAction label="Announcements" detail="Notices" onPress={() => router.push('/(admin)/announcements' as never)} />
              <QuickAction label="FAQs" detail="Support" onPress={() => router.push('/(admin)/faqs' as never)} />
              <QuickAction label="Audit Log" detail="Activity trail" onPress={() => router.push('/(admin)/audit-log' as never)} />
              <QuickAction label="Reports" detail="Analytics" onPress={() => router.push('/(admin)/reports' as never)} />
              <QuickAction label="Profile" detail="Account" onPress={() => router.push('/(admin)/profile' as never)} />
            </View>

            {/* --- Metrics grid --- */}
            <View>
              <AppText variant="heading" className="mb-3">
                Overview
              </AppText>
              <View className="flex-row flex-wrap" style={{ gap: 12 }}>
                <MetricCell label="Active batches" value={String(dashboard.data.metrics.activeBatches)} />
                <MetricCell label="Published courses" value={String(dashboard.data.metrics.publishedCourses)} />
                <MetricCell label="Active categories" value={String(dashboard.data.metrics.categories)} />
                <MetricCell label="Active enrollments" value={String(dashboard.data.metrics.activeEnrollments)} />
                <MetricCell label="Pending payments" value={String(dashboard.data.metrics.pendingPayments)} />
                <MetricCell label="Approved payments" value={String(dashboard.data.metrics.approvedPayments)} />
                <MetricCell label="Collections this month" value={formatNpr(dashboard.data.metrics.collectionsMonthNpr)} wide />
              </View>
            </View>

            {/* --- Attention / follow-ups --- */}
            {dashboard.data.attention.length > 0 ? (
              <View>
                <AppText variant="heading" className="mb-3">
                  Needs attention
                </AppText>
                <InsetGroup>
                  {dashboard.data.attention.map((item) => (
                    <ListRow
                      key={item.id}
                      leading={<AttentionDot tone={item.tone} />}
                      title={item.title}
                      subtitle={item.detail}
                      titleNumberOfLines={2}
                    />
                  ))}
                </InsetGroup>
              </View>
            ) : (
              <EmptyState icon="check-circle" title="Nothing needs attention" description="Payment reviews, attendance registers, and integrations all look fine." />
            )}

            {/* --- Service health --- */}
            <View>
              <AppText variant="heading" className="mb-3">
                Service health
              </AppText>
              <InsetGroup>
                {dashboard.data.services.map((service) => (
                  <ListRow
                    key={service.name}
                    title={service.name}
                    subtitle={`${service.healthPercent}% healthy`}
                    trailing={<StatusPill label={service.status} tone={SERVICE_STATUS_TONE[service.status] ?? 'info'} />}
                  />
                ))}
              </InsetGroup>
            </View>

            {/* --- Go-live readiness --- */}
            <View>
              <AppText variant="heading" className="mb-3">
                Go-live readiness
              </AppText>
              <Card variant="standard" style={{ gap: 16 }}>
                <ReadinessRow label="Brand" percent={dashboard.data.readiness.brand} />
                <ReadinessRow label="Launch data" percent={dashboard.data.readiness.launchData} />
                <ReadinessRow label="Policies" percent={dashboard.data.readiness.policies} />
                <ReadinessRow label="Technical" percent={dashboard.data.readiness.technical} />
              </Card>
            </View>

            {/* --- Recent activity --- */}
            {dashboard.data.audit.length > 0 ? (
              <View>
                <AppText variant="heading" className="mb-3">
                  Recent activity
                </AppText>
                <InsetGroup>
                  {dashboard.data.audit.map((entry) => (
                    <ListRow
                      key={entry.id}
                      title={entry.action}
                      subtitle={`${entry.actorLabel} · ${entry.targetLabel}`}
                      trailing={
                        <AppText variant="caption" className="text-text-muted">
                          {formatDate(entry.occurredAt)}
                        </AppText>
                      }
                    />
                  ))}
                </InsetGroup>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** `AdminAttentionService::items()`'s `tone` field has no direct `StatusTone` equivalent (no "violet" status color exists in the token set) — a plain colored dot sidesteps needing one. */
const ATTENTION_DOT_COLOR: Record<AdminAttentionTone, string> = {
  amber: COLORS.warning[500],
  blue: COLORS.info[500],
  red: COLORS.danger[500],
  violet: COLORS.accent[600],
};

function AttentionDot({ tone }: { tone: AdminAttentionTone }) {
  return <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ATTENTION_DOT_COLOR[tone] }} />;
}

/** `Admin\DashboardController::services()`'s status strings, pre-labeled by the backend — never re-derived client-side, only tone-mapped for display. */
const SERVICE_STATUS_TONE: Record<string, StatusTone> = {
  Operational: 'success',
  Maintenance: 'warning',
  Degraded: 'warning',
  Failing: 'danger',
  'Not connected': 'info',
};

/**
 * `flexBasis: '30%'` (not `flex-1`, which is `flex-basis: 0%` and so never
 * actually wraps) so eight of these — Users/Courses/Categories/Batches/
 * Classes/Announcements/FAQs/Profile — settle into three rows of three
 * (the last row short by one) instead of one squeezed-flat row.
 */
function QuickAction({ label, detail, onPress }: { label: string; detail: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{ flexBasis: '30%', flexGrow: 1 }}
      className="items-center rounded-md border border-border bg-surface px-3 py-4 active:bg-surface-sunken"
    >
      <AppText variant="label" className="text-accent-600 dark:text-accent-500">
        {label}
      </AppText>
      <AppText variant="caption" className="mt-1 text-center">
        {detail}
      </AppText>
    </Pressable>
  );
}

function MetricCell({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <View
      className="items-start justify-center rounded-md border border-border bg-surface px-4 py-3"
      style={{ flexBasis: wide ? '100%' : '47%', flexGrow: 1 }}
    >
      <AppText variant="heading-sm" numeric>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5">
        {label}
      </AppText>
    </View>
  );
}

function ReadinessRow({ label, percent }: { label: string; percent: number }) {
  return (
    <View>
      <View className="mb-2 flex-row items-center justify-between">
        <AppText variant="body-emphasis">{label}</AppText>
        <AppText variant="caption" numeric>
          {percent}%
        </AppText>
      </View>
      <ProgressBar percent={percent} />
    </View>
  );
}
