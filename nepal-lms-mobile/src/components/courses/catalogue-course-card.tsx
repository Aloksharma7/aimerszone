import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { StatusPill } from '@/components/ui/badge';
import { AppText } from '@/components/ui/text';
import { formatNpr } from '@/lib/data/format';
import type { CatalogueCourse } from '@/types/lms';

import { CourseThumbnail } from './course-thumbnail';

export type CatalogueCourseCardProps = {
  course: CatalogueCourse;
  onPress: () => void;
  className?: string;
};

/** Standard card for one `GET /public/courses` result — catalogue/explore's own list, not to be confused with `CourseCard` (an owned enrollment). */
export function CatalogueCourseCard({ course, onPress, className = '' }: CatalogueCourseCardProps) {
  return (
    <Card variant="standard" onPress={onPress} className={className}>
      <View className="flex-row" style={{ gap: 12 }}>
        <CourseThumbnail uri={course.thumbnailUrl} width={72} />
        <View className="flex-1" style={{ gap: 6 }}>
          <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
            <AppText variant="heading-sm" numberOfLines={2} className="flex-1">
              {course.shortTitle ?? course.title}
            </AppText>
            {course.accessType === 'free' ? (
              <StatusPill label="Free" tone="success" />
            ) : (
              <AppText variant="body-emphasis" numeric>
                {formatNpr(course.startingPriceNpr)}
              </AppText>
            )}
          </View>
          {course.shortDescription ? (
            <AppText variant="caption" numberOfLines={2}>
              {course.shortDescription}
            </AppText>
          ) : null}
          <AppText variant="caption" className="text-text-muted">
            {course.category?.name ?? 'General'}
            {course.teacher ? ` · ${course.teacher.name}` : ''}
          </AppText>
        </View>
      </View>
    </Card>
  );
}
