import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { ProgressBar } from '@/components/courses/progress-bar';
import { ProgressRing } from '@/components/courses/progress-ring';
import { useEnrollmentQuery } from '@/hooks/use-courses';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { formatDate } from '@/lib/data/format';

const SUB_METRICS: { key: 'attendancePercent' | 'recordingPercent' | 'testPercent' | 'syllabusPercent'; label: string }[] = [
  { key: 'attendancePercent', label: 'Attendance' },
  { key: 'recordingPercent', label: 'Recordings' },
  { key: 'testPercent', label: 'Tests' },
  { key: 'syllabusPercent', label: 'Syllabus' },
];

/** Overview — DESIGN-SYSTEM.md §8.3.1. Progress-ring hero + inset-group detail rows, both backed by the shared enrollment-detail query the persistent header also reads. */
export default function CourseOverviewScreen() {
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId: string }>();
  const enrollment = useEnrollmentQuery(enrollmentId);
  const { textSecondary } = useThemeColors();

  if (enrollment.isPending) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={{ padding: 20, gap: 16 }}>
        <SkeletonBlock width="100%" height={220} radius={22} />
        <SkeletonBlock width="100%" height={160} radius={16} />
      </ScrollView>
    );
  }

  if (enrollment.isError) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <AppText variant="body" className="text-center text-danger-700">
          {enrollment.error.message}
        </AppText>
        <Button label="Try again" onPress={() => enrollment.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
      </View>
    );
  }

  const { data } = enrollment;

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}>
      <Card variant="hero" className="items-center">
        <AppText variant="overline" className="self-start">
          Overall progress
        </AppText>
        <ProgressRing percent={data.progress.overallPercent} className="my-4" />
        <View className="w-full" style={{ gap: 12 }}>
          {SUB_METRICS.map((metric) => (
            <View key={metric.key} style={{ gap: 4 }}>
              <View className="flex-row items-center justify-between">
                <AppText variant="caption">{metric.label}</AppText>
                <AppText variant="caption" numeric>
                  {Math.round(data.progress[metric.key])}%
                </AppText>
              </View>
              <ProgressBar percent={data.progress[metric.key]} />
            </View>
          ))}
        </View>
      </Card>

      <InsetGroup>
        <ListRow
          title="Teacher"
          subtitle={data.batch.teacherNames.length > 0 ? data.batch.teacherNames.join(', ') : 'Not assigned yet'}
          leading={<Feather name="user" size={18} color={textSecondary} />}
        />
        <ListRow
          title="Schedule"
          subtitle={data.batch.scheduleSummary ?? 'Not scheduled yet'}
          leading={<Feather name="calendar" size={18} color={textSecondary} />}
        />
        <ListRow
          title="Access until"
          subtitle={formatDate(data.accessEndAt ?? data.batch.accessUntil)}
          leading={<Feather name="clock" size={18} color={textSecondary} />}
        />
      </InsetGroup>
    </ScrollView>
  );
}
