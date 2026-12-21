import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { HomeAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { LiveBadge } from '@/components/ui/live-badge';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { Banner, showToast } from '@/components/ui/toast';
import { CourseCard } from '@/components/courses/course-card';
import { CourseThumbnail } from '@/components/courses/course-thumbnail';
import { ProgressBar } from '@/components/courses/progress-bar';
import { COLORS } from '@/constants/theme';
import { useDashboardQuery } from '@/hooks/use-dashboard';
import { useJoinClassMutation } from '@/hooks/use-courses';
import { resolveAssetUrl } from '@/lib/api/assets';
import { useSessionStore } from '@/lib/auth/session-store';
import { formatRelativeToNow, formatTime } from '@/lib/data/format';
import type { ClassSession } from '@/types/lms';

/**
 * Dashboard (Home tab) — DESIGN-SYSTEM.md §8.1's full 8-block layout: home
 * header, one hero slot (next-class or active-courses-summary), a 3-up stat
 * strip, a payment-review banner, "My courses", "Continue watching",
 * "Upcoming tests", and "Announcements". Every section reads from the one
 * real `GET /student/dashboard` call — no per-section mock data.
 */
export default function DashboardScreen() {
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const dashboard = useDashboardQuery();
  const joinClass = useJoinClassMutation(dashboard.data?.nextClass?.enrollmentId ?? undefined);

  const firstName = user?.name?.split(' ')[0] ?? 'there';
  const unreadAnnouncements = dashboard.data?.announcements.filter((item) => !item.read).length ?? 0;

  async function handleJoin(sessionId: string) {
    try {
      const destination = await joinClass.mutateAsync(sessionId);
      // The backend deliberately returns signed media/join URLs as paths
      // relative to the API (see nepal-lms-api's MediaLinkService), for the
      // web app's own same-origin proxying — a mobile app has no such proxy
      // and must prefix them with the real API origin itself before opening.
      // `resolveAssetUrl` is a no-op for an already-absolute URL (e.g. a
      // YouTube link), so it's always safe to wrap with it here.
      const url = resolveAssetUrl(destination.url);
      if (!url) throw new Error('No join link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      const message = (error as { message?: string })?.message ?? 'Unable to join this class right now.';
      showToast(message, 'danger');
    }
  }

  return (
    <View className="flex-1 bg-background">
      <HomeAppBar
        eyebrow="STUDENT PORTAL"
        greeting={`Hi, ${firstName}`}
        onPressBell={() => router.push('/(student)/notifications')}
        hasUnread={unreadAnnouncements > 0}
      />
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
            {/* --- Hero slot: next class, or an active-courses summary --- */}
            {dashboard.data.nextClass ? (
              <NextClassHero
                nextClass={dashboard.data.nextClass}
                thumbnailUrl={
                  dashboard.data.activeCourses.find((enrollment) => enrollment.id === dashboard.data.nextClass?.enrollmentId)
                    ?.course.thumbnailUrl
                }
                joining={joinClass.isPending}
                onJoin={handleJoin}
              />
            ) : (
              // Was a static, non-pressable card whose own copy told the
              // student to "check My Courses" or "explore the catalogue"
              // without actually taking them there — confirmed on a real
              // device as a real dead end. Now navigates to exactly what
              // its own text says to do.
              <Card
                variant="hero"
                onPress={() =>
                  router.push(dashboard.data.activeCourses.length > 0 ? '/(student)/(tabs)/courses' : '/(student)/catalogue')
                }
              >
                <AppText variant="caption">Active courses</AppText>
                <AppText variant="display" numeric>
                  {dashboard.data.activeCourses.length}
                </AppText>
                <AppText variant="body" className="mt-1 text-text-secondary">
                  {dashboard.data.activeCourses.length > 0
                    ? 'No class scheduled right now — check My Courses for your full schedule.'
                    : 'Explore the catalogue to enroll in your first course.'}
                </AppText>
              </Card>
            )}

            {/* --- 3-up stat strip --- */}
            <View className="flex-row items-stretch rounded-md border border-border bg-surface">
              <StatCell
                label="Active courses"
                value={dashboard.data.activeCourses.length}
                onPress={() => router.push('/(student)/(tabs)/courses')}
              />
              <View className="w-px bg-border" />
              <StatCell
                label="Upcoming tests"
                value={dashboard.data.upcomingTests.length}
                onPress={() => router.push('/(student)/(tabs)/courses')}
              />
              <View className="w-px bg-border" />
              <StatCell label="Unread updates" value={unreadAnnouncements} onPress={() => router.push('/(student)/notifications')} />
            </View>

            {/* --- Payment-review banner --- */}
            {dashboard.data.paymentReviewCount > 0 ? (
              <Banner
                tone="warning"
                message={`${dashboard.data.paymentReviewCount} payment${dashboard.data.paymentReviewCount === 1 ? '' : 's'} under review`}
                onPress={() => router.push('/(student)/(tabs)/payments')}
              />
            ) : null}

            {/* --- My courses --- */}
            <View>
              <View className="mb-3 flex-row items-center justify-between">
                <AppText variant="heading">My courses</AppText>
                {dashboard.data.activeCourses.length > 3 ? (
                  <Pressable onPress={() => router.push('/(student)/(tabs)/courses')}>
                    <AppText variant="label" className="text-accent-600">
                      See all
                    </AppText>
                  </Pressable>
                ) : null}
              </View>
              {dashboard.data.activeCourses.length === 0 ? (
                <EmptyState
                  icon="book"
                  title="Explore courses"
                  description="Your enrolled courses will show up here once you enroll in a batch."
                  action={{ label: 'Browse catalogue', onPress: () => router.push('/(student)/catalogue') }}
                />
              ) : (
                <View style={{ gap: 12 }}>
                  {dashboard.data.activeCourses.slice(0, 3).map((enrollment) => (
                    <CourseCard
                      key={enrollment.id}
                      enrollment={enrollment}
                      onPress={() => router.push(`/(student)/course/${enrollment.id}`)}
                    />
                  ))}
                </View>
              )}
            </View>

            {/* --- Continue watching --- */}
            {dashboard.data.continueRecording ? (
              <View>
                <AppText variant="heading" className="mb-3">
                  Continue watching
                </AppText>
                <Card
                  variant="standard"
                  onPress={() =>
                    router.push(`/(student)/course/${dashboard.data.continueRecording?.enrollmentId}/recordings`)
                  }
                >
                  <View className="flex-row items-center" style={{ gap: 12 }}>
                    <CourseThumbnail uri={dashboard.data.continueRecording.thumbnailUrl} width={64} />
                    <View className="flex-1" style={{ gap: 6 }}>
                      <AppText variant="body-emphasis" numberOfLines={1}>
                        {dashboard.data.continueRecording.title}
                      </AppText>
                      <ProgressBar percent={dashboard.data.continueRecording.progressPercent} />
                    </View>
                    <Feather name="play-circle" size={28} color={COLORS.accent[600]} />
                  </View>
                </Card>
              </View>
            ) : null}

            {/* --- Upcoming tests --- */}
            {dashboard.data.upcomingTests.length > 0 ? (
              <View>
                <AppText variant="heading" className="mb-3">
                  Upcoming tests
                </AppText>
                <InsetGroup>
                  {dashboard.data.upcomingTests.map((test) => (
                    <ListRow
                      key={test.id}
                      title={test.title}
                      subtitle={test.courseTitle ?? undefined}
                      trailing={
                        <AppText variant="caption" className="text-text-muted">
                          {test.opensAt ? formatTime(test.opensAt) : ''}
                        </AppText>
                      }
                      onPress={() =>
                        test.enrollmentId ? router.push(`/(student)/course/${test.enrollmentId}/tests`) : undefined
                      }
                    />
                  ))}
                </InsetGroup>
              </View>
            ) : null}

            {/* --- Announcements --- */}
            {dashboard.data.announcements.length > 0 ? (
              <View>
                <AppText variant="heading" className="mb-3">
                  Announcements
                </AppText>
                <InsetGroup>
                  {dashboard.data.announcements.slice(0, 5).map((announcement) => (
                    <ListRow
                      key={announcement.id}
                      title={announcement.title}
                      titleNumberOfLines={2}
                      subtitle={announcement.summary ?? announcement.courseTitle ?? undefined}
                      leading={!announcement.read ? <View className="h-2 w-2 rounded-full bg-accent-600" /> : undefined}
                      onPress={() => router.push('/(student)/notifications')}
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

function StatCell({ label, value, onPress }: { label: string; value: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="flex-1 items-center justify-center px-2 py-3">
      <AppText variant="heading" numeric>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5 text-center">
        {label}
      </AppText>
    </Pressable>
  );
}

function NextClassHero({
  nextClass,
  thumbnailUrl,
  joining,
  onJoin,
}: {
  nextClass: ClassSession;
  thumbnailUrl: string | undefined;
  joining: boolean;
  onJoin: (sessionId: string) => void;
}) {
  return (
    <Card variant="hero" style={{ overflow: 'hidden' }}>
      {thumbnailUrl ? (
        <View style={{ position: 'absolute', right: -12, top: -12, opacity: 0.12 }}>
          <CourseThumbnail uri={thumbnailUrl} width={120} />
        </View>
      ) : null}
      <AppText variant="overline">Next class</AppText>
      <AppText variant="heading-sm" className="mt-1" numberOfLines={2}>
        {nextClass.topic}
      </AppText>
      {nextClass.courseTitle ? (
        <AppText variant="caption" className="mt-1" numberOfLines={1}>
          {nextClass.courseTitle}
          {nextClass.batchTitle ? ` · ${nextClass.batchTitle}` : ''}
        </AppText>
      ) : null}

      <View className="mt-3 flex-row items-center" style={{ gap: 8 }}>
        {nextClass.joinAvailable ? (
          <LiveBadge />
        ) : (
          <AppText variant="caption" className="text-text-secondary">
            {formatRelativeToNow(nextClass.startsAt)}
          </AppText>
        )}
      </View>

      {nextClass.joinAvailable ? (
        <Button label="Join" onPress={() => onJoin(nextClass.id)} loading={joining} className="mt-4" />
      ) : nextClass.actionReason ? (
        <AppText variant="caption" className="mt-3 text-text-muted">
          {nextClass.actionReason}
        </AppText>
      ) : null}
    </Card>
  );
}
