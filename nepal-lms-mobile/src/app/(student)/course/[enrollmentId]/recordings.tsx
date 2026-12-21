import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { showToast } from '@/components/ui/toast';
import { AppText } from '@/components/ui/text';
import { CourseThumbnail } from '@/components/courses/course-thumbnail';
import { ProgressBar } from '@/components/courses/progress-bar';
import { useCourseRecordingsQuery, usePlayRecordingMutation } from '@/hooks/use-courses';
import { resolveAssetUrl } from '@/lib/api/assets';
import { formatDurationSeconds } from '@/lib/data/format';
import type { Recording } from '@/types/lms';

/** Recordings — DESIGN-SYSTEM.md §8.3.4. 2-column 4:3 thumbnail grid; tapping mints a fresh signed URL and hands off to the device browser/player (in-app player + watermark rendering is a documented, pre-existing gap this rebuild doesn't newly introduce). */
export default function CourseRecordingsScreen() {
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const recordings = useCourseRecordingsQuery(enrollmentId);
  const playRecording = usePlayRecordingMutation(enrollmentId);

  async function handlePlay(recording: Recording) {
    if (recording.state !== 'available') return;
    try {
      const destination = await playRecording.mutateAsync(recording.id);
      // A signed uploaded-recording URL comes back relative to the API and
      // needs the origin prefixed; a YouTube/external recording's URL is
      // already absolute, and resolveAssetUrl is a no-op in that case.
      const url = resolveAssetUrl(destination.url);
      if (!url) throw new Error('No playback link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      showToast((error as { message?: string })?.message ?? 'Unable to play this recording right now.', 'danger');
    }
  }

  if (recordings.isPending) {
    return (
      <View className="flex-row flex-wrap px-5 pt-4" style={{ gap: 12 }}>
        <SkeletonBlock width="47%" height={140} radius={12} />
        <SkeletonBlock width="47%" height={140} radius={12} />
      </View>
    );
  }

  if (recordings.isError) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <AppText variant="body" className="text-center text-danger-700">
          {recordings.error.message}
        </AppText>
        <Button label="Try again" onPress={() => recordings.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
      </View>
    );
  }

  if (recordings.data.length === 0) {
    return <EmptyState icon="video" title="No recordings yet" description="Recorded sessions with watch progress will appear here once released." />;
  }

  return (
    <FlashList<Recording>
      data={recordings.data}
      keyExtractor={(item) => item.id}
      numColumns={2}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => handlePlay(item)}
          disabled={item.state !== 'available'}
          className={`flex-1 p-1.5 ${item.state === 'processing' ? 'opacity-50' : ''}`}
        >
          <CourseThumbnail uri={item.thumbnailUrl} className="w-full" />
          <View className="mt-2">
            <AppText variant="caption" numberOfLines={2}>
              {item.title}
            </AppText>
            <AppText variant="caption" className="mt-0.5 text-text-muted">
              {item.state === 'processing' ? 'Processing…' : formatDurationSeconds(item.durationSeconds)}
            </AppText>
            {item.state === 'available' && item.progressPercent > 0 ? (
              <ProgressBar percent={item.progressPercent} className="mt-1.5" />
            ) : null}
          </View>
        </Pressable>
      )}
    />
  );
}
