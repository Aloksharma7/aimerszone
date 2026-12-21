import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { CourseThumbnail } from '@/components/courses/course-thumbnail';
import { useTeacherBatchRecordingsQuery } from '@/hooks/use-teacher-batches';
import { API_ERROR_CODES } from '@/lib/api/contracts';
import { formatDurationSeconds } from '@/lib/data/format';
import type { StatusTone } from '@/components/ui/badge';
import type { TeacherRecording } from '@/types/lms';

const STATE_TONE: Record<TeacherRecording['state'], StatusTone> = {
  available: 'success',
  processing: 'warning',
};

const STATE_LABEL: Record<TeacherRecording['state'], string> = {
  available: 'Available',
  processing: 'Processing',
};

/**
 * Recordings — read-only, reached from the batch detail's "Recordings" stat
 * cell. `Teacher\RecordingController::index()` has no teacher-facing
 * playback route (`routes/api.php`'s teacher group only exposes
 * store/update/destroy/resync on a recording — the signed `/playback`
 * endpoint under `POST /student/recordings/{recording}/playback` is
 * student-only, and minting a student watch link from here would be
 * inventing an endpoint that doesn't exist), so there is no play action —
 * this is information only. `isPublicWarning` surfaces a real operational
 * signal (an accidentally-public YouTube video) that a teacher should
 * notice; uploading/editing/resyncing a recording stays a desktop-only task
 * per this app's "authoring stays desktop" judgment.
 */
export default function TeacherBatchRecordingsScreen() {
  const router = useRouter();
  const { batchId } = useLocalSearchParams<{ batchId: string }>();
  const recordings = useTeacherBatchRecordingsQuery(batchId);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Recordings" onBack={() => router.back()} />

      {recordings.isPending ? (
        <View className="flex-row flex-wrap px-5 pt-4" style={{ gap: 12 }}>
          <SkeletonBlock width="47%" height={140} radius={12} />
          <SkeletonBlock width="47%" height={140} radius={12} />
        </View>
      ) : recordings.isError ? (
        recordings.error.code === API_ERROR_CODES.notFound ? (
          <EmptyState icon="video-off" title="Batch not found" description="This batch doesn't exist or isn't assigned to you." />
        ) : (
          <View className="flex-1 items-center justify-center px-8">
            <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
              {recordings.error.message}
            </AppText>
            <Button label="Try again" onPress={() => recordings.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
          </View>
        )
      ) : recordings.data.length === 0 ? (
        <EmptyState icon="video" title="No recordings yet" description="Recordings added for this batch will appear here." />
      ) : (
        <FlashList<TeacherRecording>
          data={recordings.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View className="h-3" />}
          renderItem={({ item }) => (
            <View className="flex-row rounded-md border border-border bg-surface p-3" style={{ gap: 12 }}>
              <CourseThumbnail uri={item.thumbnailUrl} width={72} radius={10} />
              <View className="flex-1 justify-center" style={{ gap: 6 }}>
                <AppText variant="body-emphasis" numberOfLines={2}>
                  {item.title}
                </AppText>
                <AppText variant="caption" className="text-text-secondary">
                  {item.moduleTitle ? `${item.moduleTitle} · ` : ''}
                  {formatDurationSeconds(item.durationSeconds)}
                </AppText>
                <View className="flex-row flex-wrap items-center" style={{ gap: 6 }}>
                  <StatusPill label={STATE_LABEL[item.state]} tone={STATE_TONE[item.state]} />
                  {item.isPublicWarning ? <StatusPill label="Public on YouTube" tone="danger" /> : null}
                </View>
                {item.state === 'processing' && item.syncMessage ? (
                  <AppText variant="caption" className="text-text-muted" numberOfLines={2}>
                    {item.syncMessage}
                  </AppText>
                ) : null}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}
