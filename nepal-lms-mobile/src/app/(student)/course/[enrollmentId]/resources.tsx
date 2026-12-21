import { Feather } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { showToast } from '@/components/ui/toast';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useCourseResourcesQuery, useDownloadResourceMutation } from '@/hooks/use-courses';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { resolveAssetUrl } from '@/lib/api/assets';
import { formatFileSize } from '@/lib/data/format';
import type { ResourceFile } from '@/types/lms';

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

/** Resources — DESIGN-SYSTEM.md §8.3.5. Flat rows with a file-type icon; downloaded-this-session state shows a small success check next to the download icon (files can be re-downloaded, so it never replaces the icon). */
export default function CourseResourcesScreen() {
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const resources = useCourseResourcesQuery(enrollmentId);
  const download = useDownloadResourceMutation();
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set());
  const { textSecondary } = useThemeColors();

  async function handleDownload(resource: ResourceFile) {
    try {
      const destination = await download.mutateAsync(resource.id);
      // Signed resource-download URLs come back relative to the API — must
      // prefix with the API origin for a native app to actually open them.
      const url = resolveAssetUrl(destination.url);
      if (!url) throw new Error('No download link was returned.');
      await Linking.openURL(url);
      setDownloadedIds((current) => new Set(current).add(resource.id));
    } catch (error) {
      showToast((error as { message?: string })?.message ?? 'Unable to download this file right now.', 'danger');
    }
  }

  if (resources.isPending) {
    return (
      <View style={{ gap: 8 }} className="px-5 pt-4">
        <ListRowSkeleton />
        <ListRowSkeleton />
        <ListRowSkeleton />
      </View>
    );
  }

  if (resources.isError) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <AppText variant="body" className="text-center text-danger-700">
          {resources.error.message}
        </AppText>
        <Button label="Try again" onPress={() => resources.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
      </View>
    );
  }

  if (resources.data.length === 0) {
    return <EmptyState icon="file-text" title="No resources yet" description="Downloadable course materials will appear here once released." />;
  }

  return (
    <FlashList<ResourceFile>
      data={resources.data}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
      ItemSeparatorComponent={() => <View className="h-px bg-border" />}
      renderItem={({ item }) => {
        const wasDownloaded = downloadedIds.has(item.id);
        return (
          <View className="min-h-[56px] flex-row items-center py-2">
            <View className="mr-3 h-10 w-10 items-center justify-center">
              <Feather name={iconFor(item.fileType)} size={22} color={textSecondary} />
            </View>
            <View className="flex-1">
              <AppText variant="body-emphasis" numberOfLines={1}>
                {item.title}
              </AppText>
              <AppText variant="caption" className="mt-0.5">
                {formatFileSize(item.sizeBytes)}
              </AppText>
            </View>
            <Pressable
              onPress={() => handleDownload(item)}
              disabled={download.isPending}
              className="h-11 w-11 items-center justify-center"
              accessibilityLabel={`Download ${item.title}`}
            >
              {wasDownloaded ? (
                <View>
                  <Feather name="download" size={20} color={textSecondary} />
                  <View className="absolute -right-1 -top-1 h-3.5 w-3.5 items-center justify-center rounded-full bg-surface">
                    <Feather name="check-circle" size={12} color={COLORS.success[500]} />
                  </View>
                </View>
              ) : (
                <Feather name="download" size={20} color={COLORS.accent[600]} />
              )}
            </Pressable>
          </View>
        );
      }}
    />
  );
}
