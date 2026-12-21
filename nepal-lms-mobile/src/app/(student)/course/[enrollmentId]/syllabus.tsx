import { Feather } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { showToast } from '@/components/ui/toast';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useCompleteLessonMutation, useCourseSyllabusQuery } from '@/hooks/use-courses';
import { useThemeColors } from '@/hooks/use-theme-colors';
import type { SyllabusLesson } from '@/types/lms';

type Row =
  | { type: 'header'; key: string; title: string; progressPercent: number }
  | { type: 'lesson'; key: string; lesson: SyllabusLesson };

/** Syllabus — DESIGN-SYSTEM.md §8.3.2. Module-grouped lesson checklist; tapping a row (not just the leading circle) toggles completion via `POST .../lessons/{lessonId}/complete`. */
export default function CourseSyllabusScreen() {
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const syllabus = useCourseSyllabusQuery(enrollmentId);
  const completeLesson = useCompleteLessonMutation(enrollmentId);
  const { textMuted } = useThemeColors();

  const rows = useMemo<Row[]>(() => {
    if (!syllabus.data) return [];
    return syllabus.data.flatMap((module) => [
      { type: 'header' as const, key: `header-${module.id}`, title: module.title, progressPercent: module.progressPercent },
      ...module.lessons.map((lesson) => ({ type: 'lesson' as const, key: `lesson-${lesson.id}`, lesson })),
    ]);
  }, [syllabus.data]);

  async function toggleLesson(lesson: SyllabusLesson) {
    try {
      await completeLesson.mutateAsync({ lessonId: lesson.id, completed: lesson.state !== 'Completed' });
    } catch (error) {
      showToast((error as { message?: string })?.message ?? 'Unable to update this lesson.', 'danger');
    }
  }

  if (syllabus.isPending) {
    return (
      <View style={{ gap: 8 }} className="px-5 pt-4">
        <ListRowSkeleton />
        <ListRowSkeleton />
        <ListRowSkeleton />
      </View>
    );
  }

  if (syllabus.isError) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <AppText variant="body" className="text-center text-danger-700">
          {syllabus.error.message}
        </AppText>
        <Button label="Try again" onPress={() => syllabus.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
      </View>
    );
  }

  if (rows.length === 0) {
    return <EmptyState icon="check-square" title="Syllabus" description="Modules and lessons for this course will appear here once published." />;
  }

  return (
    <FlashList<Row>
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.type}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
      renderItem={({ item }) =>
        item.type === 'header' ? (
          <View className="flex-row items-center justify-between pb-2 pt-4">
            <AppText variant="label" className="text-text-muted">
              {item.title.toUpperCase()}
            </AppText>
            <AppText variant="caption" numeric>
              {Math.round(item.progressPercent)}%
            </AppText>
          </View>
        ) : (
          <Pressable
            onPress={() => toggleLesson(item.lesson)}
            disabled={completeLesson.isPending}
            className="min-h-[56px] flex-row items-center rounded-sm border-b border-border py-3 active:bg-surface-sunken"
          >
            <View className="mr-3 h-6 w-6 items-center justify-center">
              {item.lesson.state === 'Completed' ? (
                <Feather name="check-circle" size={20} color={COLORS.success[500]} />
              ) : (
                <Feather name="circle" size={20} color={textMuted} />
              )}
            </View>
            <View className="flex-1">
              <AppText variant="body" numberOfLines={2}>
                {item.lesson.title}
              </AppText>
            </View>
            {item.lesson.type ? (
              <AppText variant="caption" className="ml-2 text-text-muted">
                {item.lesson.type}
              </AppText>
            ) : null}
          </Pressable>
        )
      }
    />
  );
}
