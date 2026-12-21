import { Feather } from '@expo/vector-icons';
import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { LiveBadge } from '@/components/ui/live-badge';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import type { EnrollmentStatus, EnrollmentSummary } from '@/types/lms';

import { CourseThumbnail } from './course-thumbnail';
import { ProgressBar } from './progress-bar';

// The backend already computes a per-enrollment call-to-action
// (`EnrollmentProgressService::nextAction()`) — "Join the next live class"
// specifically means a class on THIS course starts within 2 hours. This was
// already being fetched and mapped (`EnrollmentSummary.nextAction`) but
// never actually shown anywhere, which is why a student with a live class
// on a course they hadn't opened had no way to notice it from the course
// list — only the Dashboard's single global "next class" hero could surface
// it, and only for the one chronologically-nearest class across ALL
// courses. Showing it here means every course with something to do
// surfaces that fact directly on its own card.
const LIVE_SOON_ACTION = 'Join the next live class';

const STATUS_LABEL: Record<EnrollmentStatus, string> = {
  active: 'Active',
  pending: 'Pending',
  expired: 'Completed',
  cancelled: 'Cancelled',
};

const STATUS_TONE: Record<EnrollmentStatus, StatusTone> = {
  active: 'success',
  pending: 'warning',
  expired: 'info',
  cancelled: 'danger',
};

export type CourseCardProps = {
  enrollment: EnrollmentSummary;
  onPress: () => void;
  className?: string;
};

/** Standard card (§7.5) representing one enrollment — Dashboard's "My courses" section and the My Courses tab's FlashList both use this. */
export function CourseCard({ enrollment, onPress, className = '' }: CourseCardProps) {
  return (
    <Card variant="standard" onPress={onPress} className={className}>
      <View className="flex-row" style={{ gap: 12 }}>
        <CourseThumbnail uri={enrollment.course.thumbnailUrl} width={64} />
        <View className="flex-1" style={{ gap: 6 }}>
          <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
            <AppText variant="heading-sm" numberOfLines={2} className="flex-1">
              {enrollment.course.shortTitle ?? enrollment.course.title}
            </AppText>
            {enrollment.status !== 'active' ? (
              <StatusPill label={STATUS_LABEL[enrollment.status]} tone={STATUS_TONE[enrollment.status]} />
            ) : null}
          </View>
          <AppText variant="caption" numberOfLines={1}>
            {enrollment.batch.title}
          </AppText>
          <ProgressBar percent={enrollment.progress.overallPercent} />
          <AppText variant="caption" numeric>
            {Math.round(enrollment.progress.overallPercent)}% complete
          </AppText>
          {enrollment.nextAction ? (
            <View className="mt-1 flex-row items-center" style={{ gap: 6 }}>
              {enrollment.nextAction === LIVE_SOON_ACTION ? (
                <LiveBadge label="LIVE SOON" />
              ) : (
                <Feather name="arrow-right-circle" size={14} color={COLORS.accent[600]} />
              )}
              <AppText
                variant="label"
                numberOfLines={1}
                className={enrollment.nextAction === LIVE_SOON_ACTION ? 'text-crimson-700 dark:text-crimson-500' : 'text-accent-600 dark:text-accent-500'}
              >
                {enrollment.nextAction}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
