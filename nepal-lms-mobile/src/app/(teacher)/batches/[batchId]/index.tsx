import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { ProgressBar } from '@/components/courses/progress-bar';
import { useTeacherBatchDetailQuery } from '@/hooks/use-teacher-batches';
import { formatDate } from '@/lib/data/format';
import type { StatusTone } from '@/components/ui/badge';
import type { TeacherBatchDetail, TeacherBatchStudent } from '@/types/lms';

const STUDENT_STATUS_TONE: Record<string, StatusTone> = {
  active: 'success',
  pending: 'warning',
  paused: 'warning',
  expired: 'info',
  cancelled: 'danger',
};

function capitalize(value: string): string {
  return value.length === 0 ? value : value[0].toUpperCase() + value.slice(1);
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
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} className="flex-1 active:bg-surface-sunken">
      {content}
    </Pressable>
  );
}

function StatDivider() {
  return <View className="w-px bg-border" />;
}

function BatchHeader({
  batch,
  counts,
  studentCount,
  batchId,
}: {
  batch: TeacherBatchDetail['batch'];
  counts: TeacherBatchDetail['counts'];
  studentCount: number;
  batchId: string;
}) {
  const router = useRouter();

  return (
    <View style={{ gap: 16, paddingBottom: 16 }}>
      <Card variant="hero">
        <AppText variant="overline">{batch.courseTitle}</AppText>
        <AppText variant="heading-sm" className="mt-1" numberOfLines={2}>
          {batch.batchTitle}
        </AppText>
        <AppText variant="caption" className="mt-1 text-text-secondary" numberOfLines={1}>
          {batch.scheduleSummary}
        </AppText>
        <View className="mt-4 flex-row items-center justify-between">
          <AppText variant="caption" numeric>
            {batch.studentsCount} students
          </AppText>
          {batch.nextClassAt ? (
            <AppText variant="caption" className="text-text-muted" numberOfLines={1}>
              Next: {batch.nextClassLabel ?? 'Class'} · {formatDate(batch.nextClassAt, { month: 'short', day: 'numeric' })}
            </AppText>
          ) : null}
        </View>
        <View className="mt-3 flex-row items-center" style={{ gap: 10 }}>
          <View className="flex-1">
            <ProgressBar percent={batch.syllabusProgressPercent} />
          </View>
          <AppText variant="caption" numeric>
            {batch.syllabusProgressPercent}%
          </AppText>
        </View>
      </Card>

      <View>
        <AppText variant="heading" className="mb-3">
          Overview
        </AppText>
        <View className="rounded-md border border-border bg-surface">
          <View className="flex-row items-stretch">
            <StatCell label="Classes" value={counts.classes} />
            <StatDivider />
            <StatCell label="Attendance %" value={counts.attendancePercent} />
            <StatDivider />
            <StatCell
              label="Recordings"
              value={counts.recordings}
              onPress={() => router.push(`/(teacher)/batches/${batchId}/recordings`)}
            />
          </View>
          <View className="h-px bg-border" />
          <View className="flex-row items-stretch">
            <StatCell label="Tests" value={counts.tests} onPress={() => router.push(`/(teacher)/batches/${batchId}/tests`)} />
            <StatDivider />
            <StatCell
              label="Resources"
              value={counts.resources}
              onPress={() => router.push(`/(teacher)/batches/${batchId}/resources`)}
            />
            <StatDivider />
            <StatCell label="Announcements" value={counts.announcements} />
          </View>
        </View>
      </View>

      <AppText variant="heading">Students ({studentCount})</AppText>
    </View>
  );
}

/**
 * Batch detail — `GET /teacher/batches/{batchId}` (`BatchController::show()`):
 * batch info, roster, and counts. Same visual language as the Dashboard's
 * "My batches" card (hero hierarchy, `ProgressBar`) plus the app's standard
 * 3-up stat strip (see `(teacher)/index.tsx`) for the six roll-up counts.
 * Header (hero + stats) and roster share a single `FlashList` via
 * `ListHeaderComponent` rather than nesting a list inside a `ScrollView`.
 *
 * Lives at `[batchId]/index.tsx` (not a bare `[batchId].tsx`) so the
 * Recordings/Tests/Resources stat cells below can have real sibling routes
 * (`[batchId]/recordings.tsx` etc) — read-only viewers of content that, per
 * this app's "authoring stays desktop" judgment (see those screens' own
 * comments), has no create/edit/upload screen here. Classes/Attendance %/
 * Announcements already have their own navigation elsewhere and aren't
 * wired from this stat strip.
 */
export default function TeacherBatchDetailScreen() {
  const router = useRouter();
  const { batchId } = useLocalSearchParams<{ batchId: string }>();
  const detail = useTeacherBatchDetailQuery(batchId);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title={detail.data?.batch.batchTitle ?? 'Batch'} onBack={() => router.back()} />

      {detail.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={140} radius={22} />
          <SkeletonBlock width="100%" height={64} radius={16} />
          <SkeletonBlock width="100%" height={64} radius={16} />
        </View>
      ) : detail.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {detail.error.message}
          </AppText>
          <Button label="Try again" onPress={() => detail.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<TeacherBatchStudent>
          data={detail.data.students}
          keyExtractor={(student) => student.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          ListHeaderComponent={
            <BatchHeader batch={detail.data.batch} counts={detail.data.counts} studentCount={detail.data.students.length} batchId={batchId} />
          }
          ListEmptyComponent={
            <EmptyState icon="user" title="No students yet" description="Students enrolled in this batch will show up here." />
          }
          ItemSeparatorComponent={() => <View className="ml-4 h-px bg-border" />}
          renderItem={({ item }) => (
            <ListRow
              title={item.name}
              subtitle={[item.studentCode, item.mobile ?? item.email].filter(Boolean).join(' · ') || undefined}
              trailing={<StatusPill label={capitalize(item.status)} tone={STUDENT_STATUS_TONE[item.status] ?? 'info'} />}
            />
          )}
        />
      )}
    </View>
  );
}
