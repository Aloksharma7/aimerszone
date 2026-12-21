import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { useAdminAcademicReportQuery, useAdminEnrollmentReportQuery, useAdminFinanceReportQuery } from '@/hooks/use-admin-reports';
import { API_ERROR_CODES } from '@/lib/api/contracts';
import type { ApiAdminAcademicReportRow, ApiAdminEnrollmentReportRow, ApiAdminFinanceReportRow } from '@/lib/data/api-dtos';
import { formatDate, formatNpr } from '@/lib/data/format';

const TAB_OPTIONS = ['Academic', 'Enrollments', 'Finance'] as const;
type ReportTab = (typeof TAB_OPTIONS)[number];

/**
 * Reports — `GET /admin/reports/{academic,enrollments,finance}`
 * (`Admin\ReportController`), `reports.view`-gated, read-only. Three flat,
 * bounded-size report types (~10-30 batches, 6 months, 30 days) switched via
 * a fixed 3-option `SegmentedControl` (per that component's own doc
 * comment — a scrollable `ChipTabs` row is for an open-ended set, this is a
 * small fixed one that fits on one line), each rendered as a plain list of
 * cards rather than `FlashList` since none of the three rows counts is
 * large enough to need virtualization. No filter UI for this first pass —
 * each endpoint's own server-side default window (6 months / 30 days) is
 * enough, matching this app's established judgment not to build a filter UI
 * until it's actually requested. `Api*ReportRow` DTOs are used directly as
 * this screen's data type — see `lib/data/adapters.ts`'s comment on why no
 * adapter exists for these three.
 */
export default function AdminReportsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<ReportTab>('Academic');

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Reports" onBack={() => router.back()} />
      <View className="px-5 pb-4 pt-4">
        <SegmentedControl options={[...TAB_OPTIONS]} value={tab} onChange={(value) => setTab(value as ReportTab)} />
      </View>

      {tab === 'Academic' ? <AcademicReport /> : tab === 'Enrollments' ? <EnrollmentReport /> : <FinanceReport />}
    </View>
  );
}

/** Shared pending/error skeleton so each of the three report bodies below stays a plain data-only component. */
function ReportStateGate({
  isPending,
  isError,
  error,
  onRetry,
  isEmpty,
  emptyTitle,
  emptyDescription,
  children,
}: {
  isPending: boolean;
  isError: boolean;
  error?: { code: string; message: string } | null;
  onRetry: () => void;
  isEmpty: boolean;
  emptyTitle: string;
  emptyDescription: string;
  children: ReactNode;
}) {
  if (isPending) {
    return (
      <View style={{ gap: 12 }} className="px-5 pt-2">
        <SkeletonBlock width="100%" height={96} radius={16} />
        <SkeletonBlock width="100%" height={96} radius={16} />
        <SkeletonBlock width="100%" height={96} radius={16} />
      </View>
    );
  }

  if (isError) {
    if (error?.code === API_ERROR_CODES.forbidden) {
      return <EmptyState icon="lock" title="No access" description="You don't have permission to view reports." />;
    }
    return (
      <View className="flex-1 items-center justify-center px-8">
        <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
          {error?.message}
        </AppText>
        <Button label="Try again" onPress={onRetry} variant="secondary" fullWidth={false} className="mt-4" />
      </View>
    );
  }

  if (isEmpty) {
    return <EmptyState icon="bar-chart-2" title={emptyTitle} description={emptyDescription} />;
  }

  return <>{children}</>;
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 items-center justify-center rounded-md bg-surface-sunken px-2 py-2">
      <AppText variant="body-emphasis" numeric>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5 text-center">
        {label}
      </AppText>
    </View>
  );
}

/** `GET /admin/reports/academic` — one card per batch. */
function AcademicReport() {
  const report = useAdminAcademicReportQuery();
  const rows = report.data ?? [];

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 12 }}>
      <ReportStateGate
        isPending={report.isPending}
        isError={report.isError}
        error={report.error}
        onRetry={() => report.refetch()}
        isEmpty={rows.length === 0}
        emptyTitle="No batches yet"
        emptyDescription="Academic performance per batch will show up here once batches have enrollments."
      >
        {rows.map((row: ApiAdminAcademicReportRow) => (
          <Card key={row.id} variant="standard">
            <AppText variant="body-emphasis" numberOfLines={2}>
              {row.batch}
            </AppText>
            <AppText variant="caption" className="mt-0.5 text-text-secondary" numeric>
              {row.students} student{row.students === 1 ? '' : 's'}
            </AppText>
            <View className="mt-3 flex-row" style={{ gap: 8 }}>
              <StatCell label="Attendance" value={row.attendance} />
              <StatCell label="Test avg" value={row.testAverage} />
              <StatCell label="Syllabus" value={row.syllabus} />
              <StatCell label="Recordings" value={row.recordings} />
            </View>
            {row.followUp > 0 ? (
              <StatusPill label={`${row.followUp} need follow-up`} tone="warning" className="mt-3" />
            ) : null}
          </Card>
        ))}
      </ReportStateGate>
    </ScrollView>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ minWidth: '30%' }}>
      <AppText variant="body-emphasis" numeric>
        {value}
      </AppText>
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

/** `GET /admin/reports/enrollments` — one row per month; the backend builds it oldest-to-newest, reversed here for a most-recent-first feel. */
function EnrollmentReport() {
  const report = useAdminEnrollmentReportQuery();
  const rows = [...(report.data ?? [])].reverse();

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 12 }}>
      <ReportStateGate
        isPending={report.isPending}
        isError={report.isError}
        error={report.error}
        onRetry={() => report.refetch()}
        isEmpty={rows.length === 0}
        emptyTitle="No enrollment data yet"
        emptyDescription="Monthly enrollment activity will show up here."
      >
        {rows.map((row: ApiAdminEnrollmentReportRow) => (
          <Card key={row.id} variant="standard">
            <AppText variant="body-emphasis">{row.period}</AppText>
            <View className="mt-3 flex-row flex-wrap" style={{ gap: 12, rowGap: 10 }}>
              <MiniStat label="New" value={row.new} />
              <MiniStat label="Approved" value={row.approved} />
              <MiniStat label="Pending" value={row.pending} />
              <MiniStat label="Rejected" value={row.rejected} />
              <MiniStat label="Free" value={row.free} />
              <MiniStat label="Transfers" value={row.transfers} />
            </View>
          </Card>
        ))}
      </ReportStateGate>
    </ScrollView>
  );
}

function MoneyRow({ label, value, emphasis }: { label: string; value: number; emphasis?: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <AppText variant={emphasis ? 'body-emphasis' : 'caption'} className={emphasis ? undefined : 'text-text-secondary'}>
        {label}
      </AppText>
      <AppText variant={emphasis ? 'body-emphasis' : 'body'} numeric>
        {formatNpr(value)}
      </AppText>
    </View>
  );
}

/** `GET /admin/reports/finance` — one row per day, already most-recent-first server-side; never re-reversed client-side. */
function FinanceReport() {
  const report = useAdminFinanceReportQuery();
  const rows = report.data ?? [];

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 12 }}>
      <ReportStateGate
        isPending={report.isPending}
        isError={report.isError}
        error={report.error}
        onRetry={() => report.refetch()}
        isEmpty={rows.length === 0}
        emptyTitle="No finance data yet"
        emptyDescription="Daily collections and refunds will show up here."
      >
        {rows.map((row: ApiAdminFinanceReportRow) => (
          <Card key={row.id} variant="standard">
            <View className="flex-row items-center justify-between">
              <AppText variant="body-emphasis">{formatDate(row.date)}</AppText>
              <AppText variant="caption" numeric className="text-text-secondary">
                {row.transactions} txn{row.transactions === 1 ? '' : 's'}
              </AppText>
            </View>
            <View className="mt-3" style={{ gap: 6 }}>
              <MoneyRow label="Gross" value={row.gross} />
              <MoneyRow label="Refunds" value={-row.refunds} />
              <MoneyRow label="Adjustments" value={row.adjustments} />
              <View className="my-1 h-px bg-border" />
              <MoneyRow label="Net" value={row.net} emphasis />
            </View>
            {row.pending > 0 ? <StatusPill label={`${row.pending} pending`} tone="warning" className="mt-3" /> : null}
          </Card>
        ))}
      </ReportStateGate>
    </ScrollView>
  );
}
