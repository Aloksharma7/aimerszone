import { useRouter } from 'expo-router';
import { Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { StatusPill } from '@/components/ui/badge';
import { HomeAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { LiveBadge } from '@/components/ui/live-badge';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { ProgressBar } from '@/components/courses/progress-bar';
import { PortalMenu } from '@/components/navigation/portal-menu';
import { COLORS } from '@/constants/theme';
import { useStartTeacherClassMutation, useTeacherDashboardQuery } from '@/hooks/use-teacher-dashboard';
import { resolveAssetUrl } from '@/lib/api/assets';
import { useSessionStore } from '@/lib/auth/session-store';
import { formatRelativeToNow, formatTime } from '@/lib/data/format';
import { usePortalMenuStore } from '@/lib/ui/menu-store';
import type { TeacherClassSession } from '@/types/lms';

const TEACHER_MENU_ITEMS = [
  { label: 'Batches', icon: 'layers' as const, href: '/(teacher)/batches' },
  { label: 'Classes', icon: 'video' as const, href: '/(teacher)/classes' },
  { label: 'Attendance', icon: 'check-square' as const, href: '/(teacher)/attendance' },
  { label: 'Announcements', icon: 'bell' as const, href: '/(teacher)/announcements' },
  { label: 'Profile & Security', icon: 'user' as const, href: '/(teacher)/profile' },
];

/**
 * Teacher Dashboard — built to the same 8-block visual convention as the
 * Student Dashboard (`(student)/(tabs)/index.tsx`): home header, one hero
 * slot, a 3-up stat strip, then list sections. Every section reads from the
 * one real `GET /teacher/dashboard` call
 * (`Teacher\DashboardController::__invoke()`), verified directly against
 * the backend controller — there is no API-CONTRACT.md entry for this
 * portal yet.
 *
 * No tab bar exists for this portal yet (out of scope here — only
 * Dashboard + Announcements + the shared Profile screens were built), so
 * the header's bell/menu icons are the only way to reach Announcements and
 * Profile & Security.
 */
export default function TeacherDashboardScreen() {
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const dashboard = useTeacherDashboardQuery();
  const startClass = useStartTeacherClassMutation();
  const openMenu = usePortalMenuStore((state) => state.open);

  const firstName = user?.name?.split(' ')[0] ?? 'there';

  async function handleStart(sessionId: string) {
    try {
      const result = await startClass.mutateAsync(sessionId);
      const url = resolveAssetUrl(result.redirectUrl);
      if (!url) throw new Error('No host link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      const message = (error as { message?: string })?.message ?? 'Unable to start this class right now.';
      showToast(message, 'danger');
    }
  }

  return (
    <View className="flex-1 bg-background">
      <HomeAppBar
        eyebrow="TEACHER PORTAL"
        greeting={`Hi, ${firstName}`}
        // Bare folder path, not "/announcements/index" or "/profile/index" —
        // Expo Router's generated route types confirm the folder path alone
        // (collapsing to that folder's index.tsx) is the correct address;
        // an earlier, now-reverted fix on the Student portal made this exact
        // mistake and produced a real "this screen doesn't exist" error.
        // The `as never` cast is needed only because `.expo/types/router.d.ts`
        // (Metro's file-watcher output) hasn't regenerated for these brand
        // new routes yet in this environment — the same situation already
        // handled the same way in `lib/auth/roles.ts`/`use-require-portal-role.tsx`.
        onPressBell={() => router.push('/(teacher)/announcements' as never)}
        onPressMenu={openMenu}
      />
      <PortalMenu portalLabel="TEACHER PORTAL" items={TEACHER_MENU_ITEMS} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}
        refreshControl={
          <RefreshControl refreshing={dashboard.isRefetching} onRefresh={() => dashboard.refetch()} tintColor={COLORS.accent[600]} />
        }
      >
        {dashboard.isPending ? (
          <View style={{ gap: 16 }}>
            <Card variant="hero">
              <View style={{ gap: 8 }}>
                <SkeletonBlock width="50%" height={16} />
                <SkeletonBlock width="80%" height={28} />
                <SkeletonBlock width="100%" height={44} radius={16} />
              </View>
            </Card>
            <SkeletonBlock width="100%" height={64} radius={16} />
          </View>
        ) : dashboard.isError ? (
          <Card variant="hero">
            <AppText variant="body" className="text-danger-700">
              {dashboard.error.message}
            </AppText>
            <Button label="Try again" onPress={() => dashboard.refetch()} variant="secondary" className="mt-4" fullWidth={false} />
          </Card>
        ) : (
          <>
            {/* --- Hero slot: next session, or an assigned-batches summary --- */}
            {dashboard.data.nextSession ? (
              <NextSessionHero
                session={dashboard.data.nextSession}
                starting={startClass.isPending && startClass.variables === dashboard.data.nextSession.id}
                onStart={handleStart}
              />
            ) : (
              <Card variant="hero">
                <AppText variant="caption">Assigned batches</AppText>
                <AppText variant="display" numeric>
                  {dashboard.data.metrics.assignedBatches}
                </AppText>
                <AppText variant="body" className="mt-1 text-text-secondary">
                  {dashboard.data.metrics.assignedBatches > 0
                    ? 'No class scheduled right now.'
                    : 'You have no assigned batches yet.'}
                </AppText>
              </Card>
            )}

            {/* --- 3-up stat strip --- */}
            {/* "Classes today"/"Attendance actions" now tap through to the
                Classes/Attendance lists built alongside this wiring — the
                new screens would otherwise have no entry point from this
                portal at all, since there's still no tab bar. */}
            <View className="flex-row items-stretch rounded-md border border-border bg-surface">
              <StatCell
                label="Classes today"
                value={dashboard.data.metrics.classesToday}
                onPress={() => router.push('/(teacher)/classes' as never)}
              />
              <View className="w-px bg-border" />
              <StatCell
                label="Attendance actions"
                value={dashboard.data.metrics.attendanceActions}
                onPress={() => router.push('/(teacher)/attendance' as never)}
              />
              <View className="w-px bg-border" />
              <StatCell label="Active students" value={dashboard.data.metrics.activeStudents} />
            </View>

            {/* --- Today's classes --- */}
            {dashboard.data.todaySessions.length > 0 ? (
              <View>
                <AppText variant="heading" className="mb-3">
                  Today&apos;s classes
                </AppText>
                <InsetGroup>
                  {dashboard.data.todaySessions.map((session) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      starting={startClass.isPending && startClass.variables === session.id}
                      onStart={handleStart}
                      onPress={() => router.push(`/(teacher)/classes/${session.id}` as never)}
                    />
                  ))}
                </InsetGroup>
              </View>
            ) : null}

            {/* --- Follow-ups --- */}
            {dashboard.data.followUps.length > 0 ? (
              <View>
                <AppText variant="heading" className="mb-3">
                  Follow-ups
                </AppText>
                <InsetGroup>
                  {dashboard.data.followUps.map((item) => (
                    <ListRow
                      key={item.id}
                      title={item.title}
                      subtitle={item.detail}
                      titleNumberOfLines={2}
                      // Only the attendance follow-up has a screen in this
                      // portal yet (recording/test destinations don't exist
                      // here) — those stay informational rows.
                      onPress={item.type === 'attendance' ? () => router.push('/(teacher)/attendance' as never) : undefined}
                    />
                  ))}
                </InsetGroup>
              </View>
            ) : null}

            {/* --- My batches --- */}
            <View>
              <View className="mb-3 flex-row items-center justify-between">
                <AppText variant="heading">My batches</AppText>
                {dashboard.data.batches.length > 0 ? (
                  <Pressable onPress={() => router.push('/(teacher)/batches' as never)} hitSlop={8}>
                    <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                      View all
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
              {dashboard.data.batches.length === 0 ? (
                <EmptyState icon="users" title="No assigned batches" description="Batches assigned to you will show up here." />
              ) : (
                <View style={{ gap: 12 }}>
                  {dashboard.data.batches.slice(0, 3).map((batch) => (
                    <Card key={batch.id} variant="standard" onPress={() => router.push(`/(teacher)/batches/${batch.id}` as never)}>
                      <View className="flex-row items-start justify-between">
                        <View className="flex-1 pr-3">
                          <AppText variant="body-emphasis" numberOfLines={1}>
                            {batch.batchTitle}
                          </AppText>
                          <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                            {batch.courseTitle}
                          </AppText>
                        </View>
                        <AppText variant="caption" numeric>
                          {batch.studentsCount} students
                        </AppText>
                      </View>
                      <AppText variant="caption" className="mt-3 text-text-secondary" numberOfLines={1}>
                        {batch.scheduleSummary}
                      </AppText>
                      <View className="mt-3 flex-row items-center" style={{ gap: 10 }}>
                        <View className="flex-1">
                          <ProgressBar percent={batch.syllabusProgressPercent} />
                        </View>
                        <AppText variant="caption" numeric>
                          {batch.syllabusProgressPercent}%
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

function StatCell({ label, value, onPress }: { label: string; value: number; onPress?: () => void }) {
  const content = (
    <View className="flex-1 items-center justify-center px-2 py-3">
      <AppText variant="heading" numeric>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5 text-center">
        {label}
      </AppText>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="flex-1 active:bg-surface-sunken">
      {content}
    </Pressable>
  );
}

/** `ClassSessionStatus` values not otherwise shown a badge (`scheduled`/`completed`) render nothing extra — the time/live badge already carries the meaning. */
function SessionStatusExtra({ status }: { status: TeacherClassSession['status'] }) {
  if (status === 'cancelled') return <StatusPill label="Cancelled" tone="danger" />;
  if (status === 'rescheduled') return <StatusPill label="Rescheduled" tone="warning" />;
  return null;
}

function SessionRow({
  session,
  starting,
  onStart,
  onPress,
}: {
  session: TeacherClassSession;
  starting: boolean;
  onStart: (sessionId: string) => void;
  onPress?: () => void;
}) {
  const canStartNow = session.canStart && session.startAvailable;

  return (
    <ListRow
      title={session.title}
      subtitle={`${session.batchTitle} • ${session.studentsCount} students`}
      onPress={onPress}
      trailing={
        session.status === 'live' ? (
          <LiveBadge />
        ) : canStartNow ? (
          <Button label="Start" onPress={() => onStart(session.id)} loading={starting} fullWidth={false} className="h-9 px-3" />
        ) : session.status === 'cancelled' || session.status === 'rescheduled' ? (
          <SessionStatusExtra status={session.status} />
        ) : (
          <AppText variant="caption" className="text-text-muted">
            {formatTime(session.startsAt)}
          </AppText>
        )
      }
    />
  );
}

function NextSessionHero({
  session,
  starting,
  onStart,
}: {
  session: TeacherClassSession;
  starting: boolean;
  onStart: (sessionId: string) => void;
}) {
  const canStartNow = session.canStart && session.startAvailable;

  return (
    <Card variant="hero">
      <AppText variant="overline">Next class</AppText>
      <AppText variant="heading-sm" className="mt-1" numberOfLines={2}>
        {session.title}
      </AppText>
      <AppText variant="caption" className="mt-1" numberOfLines={1}>
        {session.courseTitle} · {session.batchTitle}
      </AppText>

      <View className="mt-3 flex-row items-center" style={{ gap: 8 }}>
        {session.status === 'live' ? (
          <LiveBadge />
        ) : (
          <AppText variant="caption" className="text-text-secondary">
            {formatRelativeToNow(session.startsAt)}
          </AppText>
        )}
      </View>

      {canStartNow ? (
        <Button label="Start class" onPress={() => onStart(session.id)} loading={starting} className="mt-4" />
      ) : session.status !== 'live' ? (
        <AppText variant="caption" className="mt-3 text-text-muted">
          The host link opens 30 minutes before the class starts.
        </AppText>
      ) : null}
    </Card>
  );
}
