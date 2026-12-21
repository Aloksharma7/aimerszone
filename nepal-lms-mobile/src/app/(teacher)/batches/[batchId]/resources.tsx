import { Feather } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { useTeacherBatchResourcesQuery } from '@/hooks/use-teacher-batches';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { API_ERROR_CODES } from '@/lib/api/contracts';
import { formatFileSize } from '@/lib/data/format';
import type { TeacherResourceFile } from '@/types/lms';

const FILE_ICON: Record<string, keyof typeof Feather.glyphMap> = {
  pdf: 'file-text',
  doc: 'file-text',
  docx: 'file-text',
  ppt: 'file',
  pptx: 'file',
  xls: 'grid',
  xlsx: 'grid',
};

function iconFor(fileType: string | null): keyof typeof Feather.glyphMap {
  if (!fileType) return 'file';
  return FILE_ICON[fileType.toLowerCase()] ?? 'file';
}

/**
 * Resources — read-only, reached from the batch detail's "Resources" stat
 * cell. Shows the same file-row treatment as the student-facing Resources
 * screen plus the teacher-only staging/visibility signals
 * (`released`/`downloadCount`/`isPublic`) `Teacher\ResourceController::index()`
 * adds. No download or upload action here — a teacher confirming a file
 * downloads correctly, or uploading a new one, is a desktop task per this
 * app's "authoring stays desktop" judgment.
 */
export default function TeacherBatchResourcesScreen() {
  const router = useRouter();
  const { batchId } = useLocalSearchParams<{ batchId: string }>();
  const resources = useTeacherBatchResourcesQuery(batchId);
  const { textSecondary } = useThemeColors();

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Resources" onBack={() => router.back()} />

      {resources.isPending ? (
        <View style={{ gap: 8 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : resources.isError ? (
        resources.error.code === API_ERROR_CODES.notFound ? (
          <EmptyState icon="file-minus" title="Batch not found" description="This batch doesn't exist or isn't assigned to you." />
        ) : (
          <View className="flex-1 items-center justify-center px-8">
            <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
              {resources.error.message}
            </AppText>
            <Button label="Try again" onPress={() => resources.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
          </View>
        )
      ) : resources.data.length === 0 ? (
        <EmptyState icon="file-text" title="No resources yet" description="Files added for this batch will appear here." />
      ) : (
        <FlashList<TeacherResourceFile>
          data={resources.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View className="h-px bg-border" />}
          renderItem={({ item }) => (
            <View className="min-h-[56px] flex-row items-center py-2">
              <View className="mr-3 h-10 w-10 items-center justify-center">
                <Feather name={iconFor(item.fileType)} size={22} color={textSecondary} />
              </View>
              <View className="flex-1">
                <AppText variant="body-emphasis" numberOfLines={1}>
                  {item.title}
                </AppText>
                <AppText variant="caption" className="mt-0.5">
                  {formatFileSize(item.sizeBytes)} · {item.downloadCount} download{item.downloadCount === 1 ? '' : 's'}
                </AppText>
                <View className="mt-1.5 flex-row flex-wrap items-center" style={{ gap: 6 }}>
                  <StatusPill label={item.released ? 'Released' : 'Staged'} tone={item.released ? 'success' : 'warning'} />
                  {item.isPublic ? <StatusPill label="Public" tone="info" /> : null}
                </View>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}
