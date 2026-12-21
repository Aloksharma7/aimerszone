import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Linking, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LiveBadge } from '@/components/ui/live-badge';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { showToast } from '@/components/ui/toast';
import { AppText } from '@/components/ui/text';
import { useCourseClassesQuery, useJoinClassMutation } from '@/hooks/use-courses';
import { resolveAssetUrl } from '@/lib/api/assets';
import { formatDate, formatTime } from '@/lib/data/format';
import type { ClassSession } from '@/types/lms';

type Row = { type: 'header'; key: string; label: string } | { type: 'session'; key: string; session: ClassSession };

function dateGroupLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000);
  if (diffDays === 0) return 'TODAY';
  if (diffDays === 1) return 'TOMORROW';
  return formatDate(iso, { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase();
}

/** Classes (schedule) — DESIGN-SYSTEM.md §8.3.3. Date-grouped session cards; a joinable-now session shows the crimson `LiveBadge` plus a solid Join button, everything else shows a quiet start-time caption with no button. */
export default function CourseClassesScreen() {
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const classes = useCourseClassesQuery(enrollmentId);
  const joinClass = useJoinClassMutation(enrollmentId);

  const rows = useMemo<Row[]>(() => {
    if (!classes.data) return [];
    const sorted = [...classes.data].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    const result: Row[] = [];
    let lastLabel = '';
    for (const session of sorted) {
      const label = dateGroupLabel(session.startsAt);
      if (label !== lastLabel) {
        result.push({ type: 'header', key: `header-${label}-${session.id}`, label });
        lastLabel = label;
      }
      result.push({ type: 'session', key: `session-${session.id}`, session });
    }
    return result;
  }, [classes.data]);

  async function handleJoin(sessionId: string) {
    try {
      const destination = await joinClass.mutateAsync(sessionId);
      // Signed join URLs come back relative to the API — must prefix with
      // the API origin for a native app to actually open them.
      const url = resolveAssetUrl(destination.url);
      if (!url) throw new Error('No join link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      showToast((error as { message?: string })?.message ?? 'Unable to join this class right now.', 'danger');
    }
  }

  if (classes.isPending) {
    return (
      <View style={{ gap: 12 }} className="px-5 pt-4">
        <ListRowSkeleton />
        <ListRowSkeleton />
      </View>
    );
  }

  if (classes.isError) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <AppText variant="body" className="text-center text-danger-700">
          {classes.error.message}
        </AppText>
        <Button label="Try again" onPress={() => classes.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
      </View>
    );
  }

  if (rows.length === 0) {
    return <EmptyState icon="calendar" title="No classes scheduled" description="Upcoming and past sessions for this course will appear here." />;
  }

  return (
    <FlashList<Row>
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.type}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      renderItem={({ item }) =>
        item.type === 'header' ? (
          <AppText variant="overline" className="pb-1 pt-3">
            {item.label}
          </AppText>
        ) : (
          <Card variant="standard">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <View className="flex-row items-center" style={{ gap: 8 }}>
                  <AppText variant="body-emphasis">
                    {formatTime(item.session.startsAt)} – {formatTime(item.session.endsAt)}
                  </AppText>
                  {item.session.joinAvailable ? <LiveBadge /> : null}
                </View>
                <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                  {item.session.topic}
                </AppText>
                {item.session.teacherName ? (
                  <AppText variant="caption" className="text-text-muted" numberOfLines={1}>
                    {item.session.teacherName}
                  </AppText>
                ) : null}
              </View>
              {item.session.joinAvailable ? (
                <Button label="Join" onPress={() => handleJoin(item.session.id)} loading={joinClass.isPending} fullWidth={false} />
              ) : (
                <AppText variant="caption" className="text-text-muted">
                  {item.session.actionReason ?? `Starts ${formatTime(item.session.startsAt)}`}
                </AppText>
              )}
            </View>
          </Card>
        )
      }
    />
  );
}
