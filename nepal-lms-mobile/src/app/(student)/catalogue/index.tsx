import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { InputField } from '@/components/ui/input';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { showToast } from '@/components/ui/toast';
import { AppText } from '@/components/ui/text';
import { CatalogueCourseCard } from '@/components/courses/catalogue-course-card';
import { CourseThumbnail } from '@/components/courses/course-thumbnail';
import { COLORS } from '@/constants/theme';
import { useCatalogueCoursesQuery, useEnrollFreeMutation } from '@/hooks/use-catalogue';
import { formatNpr } from '@/lib/data/format';
import type { CatalogueBatch, CatalogueCourse } from '@/types/lms';

/** Course catalogue / explore — DESIGN-SYSTEM.md doesn't spec this screen by name (§8 covers Dashboard through Support), so it borrows the same card/list/sheet vocabulary those sections already use. Real `GET /public/courses`, paginated via FlashList. */
export default function CatalogueScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CatalogueCourse | null>(null);
  const catalogue = useCatalogueCoursesQuery(query.trim());
  const enrollFree = useEnrollFreeMutation();

  const courses = useMemo(() => catalogue.data?.pages.flatMap((page) => page.items) ?? [], [catalogue.data]);

  async function handleEnrollFree(batch: CatalogueBatch) {
    try {
      const result = await enrollFree.mutateAsync(batch.id);
      showToast(`Enrolled in ${result.courseTitle}`, 'success');
      setSelected(null);
      router.push(`/(student)/course/${result.enrollmentId}`);
    } catch (error) {
      showToast((error as { message?: string })?.message ?? 'Unable to enroll right now.', 'danger');
    }
  }

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Explore courses" onBack={() => router.back()} />
      <View className="px-5 pb-3 pt-4">
        <InputField placeholder="Search courses" value={query} onChangeText={setQuery} returnKeyType="search" autoCorrect={false} />
      </View>

      {catalogue.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : catalogue.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700">
            {catalogue.error.message}
          </AppText>
          <Button label="Try again" onPress={() => catalogue.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : courses.length === 0 ? (
        <EmptyState
          icon="search"
          title="No results"
          description={query ? 'Try a different search term.' : 'No courses are published yet — check back soon.'}
          action={query ? { label: 'Clear search', onPress: () => setQuery('') } : undefined}
        />
      ) : (
        <FlashList<CatalogueCourse>
          data={courses}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => <CatalogueCourseCard course={item} onPress={() => setSelected(item)} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (catalogue.hasNextPage && !catalogue.isFetchingNextPage) void catalogue.fetchNextPage();
          }}
          ListFooterComponent={catalogue.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null}
        />
      )}

      <BottomSheet visible={Boolean(selected)} onClose={() => setSelected(null)}>
        {selected ? (
          <View style={{ gap: 16, paddingBottom: 8 }}>
            <View className="flex-row" style={{ gap: 12 }}>
              <CourseThumbnail uri={selected.thumbnailUrl} width={72} />
              <View className="flex-1" style={{ gap: 4 }}>
                <AppText variant="heading-sm" numberOfLines={2}>
                  {selected.title}
                </AppText>
                {selected.teacher ? <AppText variant="caption">{selected.teacher.name}</AppText> : null}
              </View>
            </View>
            {selected.description ?? selected.shortDescription ? (
              <AppText variant="body" className="text-text-secondary">
                {selected.description ?? selected.shortDescription}
              </AppText>
            ) : null}

            <View>
              <AppText variant="label" className="mb-2 text-text-secondary">
                Batches
              </AppText>
              <View style={{ gap: 8 }}>
                {selected.batches.map((batch) => (
                  <View key={batch.id} className="flex-row items-center justify-between rounded-sm border border-border px-3 py-3">
                    <View className="flex-1 pr-2">
                      <AppText variant="body-emphasis" numberOfLines={1}>
                        {batch.title}
                      </AppText>
                      {batch.scheduleSummary ? (
                        <AppText variant="caption" numberOfLines={1}>
                          {batch.scheduleSummary}
                        </AppText>
                      ) : null}
                    </View>
                    {selected.accessType === 'free' ? (
                      <Button
                        label="Enroll free"
                        onPress={() => handleEnrollFree(batch)}
                        loading={enrollFree.isPending}
                        fullWidth={false}
                      />
                    ) : (
                      <AppText variant="body-emphasis" numeric>
                        {formatNpr(batch.priceNpr)}
                      </AppText>
                    )}
                  </View>
                ))}
              </View>
            </View>
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}
