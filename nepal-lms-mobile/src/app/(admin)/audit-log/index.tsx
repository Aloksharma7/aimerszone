import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipTabs } from '@/components/ui/segmented-control';
import { EmptyState } from '@/components/ui/empty-state';
import { InputField } from '@/components/ui/input';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useAdminAuditLogQuery } from '@/hooks/use-admin-audit-log';
import { API_ERROR_CODES } from '@/lib/api/contracts';
import type { ApiAdminAuditActionGroup } from '@/lib/data/api-dtos';
import { formatDate, formatTime } from '@/lib/data/format';
import type { AdminAuditLogEntry } from '@/types/lms';

/**
 * `AuditLogController::ACTION_GROUPS`' exact four keys, plus an implicit
 * "All" — never invented client-side, read directly off the backend
 * constant.
 */
const GROUP_OPTIONS = ['All', 'Identity & Access', 'Payments', 'Learning Operations', 'Settings'] as const;
type GroupOption = (typeof GROUP_OPTIONS)[number];

const GROUP_TO_QUERY: Record<GroupOption, ApiAdminAuditActionGroup | ''> = {
  All: '',
  'Identity & Access': 'identity_access',
  Payments: 'payments',
  'Learning Operations': 'learning_operations',
  Settings: 'settings',
};

/** Debounces the raw text input so a keystroke doesn't fire a new `GET /admin/audit-logs?search=` request on every character. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * Audit Log — `GET /admin/audit-logs` (`Admin\AuditLogController::index()`),
 * `audit.view`-gated, read-only. Searchable + action-group-filterable,
 * paginated via `FlashList` + `useInfiniteQuery`, same shape as the Users
 * list (`(admin)/users/index.tsx`). No detail screen — each row already
 * shows actor/action/target/reason/date directly, and entries are never
 * editable per the backend controller's own doc comment.
 */
export default function AdminAuditLogScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [groupOption, setGroupOption] = useState<GroupOption>('All');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const auditLog = useAdminAuditLogQuery(debouncedSearch, GROUP_TO_QUERY[groupOption]);

  const rows = useMemo(() => auditLog.data?.pages.flatMap((page) => page.items) ?? [], [auditLog.data]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Audit Log" onBack={() => router.back()} />

      <View className="px-5 pb-3 pt-4">
        <InputField placeholder="Search action, actor, target, or reason" value={search} onChangeText={setSearch} returnKeyType="search" autoCorrect={false} />
      </View>
      <ChipTabs options={[...GROUP_OPTIONS]} value={groupOption} onChange={(value) => setGroupOption(value as GroupOption)} className="mb-2" />

      {auditLog.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : auditLog.isError ? (
        auditLog.error.code === API_ERROR_CODES.forbidden ? (
          <EmptyState icon="lock" title="No access" description="You don't have permission to view the audit log." />
        ) : (
          <View className="flex-1 items-center justify-center px-8">
            <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
              {auditLog.error.message}
            </AppText>
            <Button label="Try again" onPress={() => auditLog.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
          </View>
        )
      ) : rows.length === 0 ? (
        <EmptyState
          icon="shield"
          title="No entries found"
          description={debouncedSearch || groupOption !== 'All' ? 'Try a different search or filter.' : 'Actions taken across the platform will show up here.'}
          action={debouncedSearch ? { label: 'Clear search', onPress: () => setSearch('') } : undefined}
        />
      ) : (
        <FlashList<AdminAuditLogEntry>
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (auditLog.hasNextPage && !auditLog.isFetchingNextPage) void auditLog.fetchNextPage();
          }}
          ListFooterComponent={auditLog.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null}
          renderItem={({ item }) => (
            <Card variant="standard">
              <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                <AppText variant="body-emphasis" className="flex-1" numberOfLines={2}>
                  {item.action}
                </AppText>
                <AppText variant="caption" numeric className="text-text-muted">
                  {formatDate(item.occurredAt)} · {formatTime(item.occurredAt)}
                </AppText>
              </View>
              <AppText variant="caption" className="mt-1 text-text-secondary" numberOfLines={1}>
                {item.actorLabel} → {item.targetLabel}
              </AppText>
              {item.reason ? (
                <AppText variant="caption" className="mt-2 text-text-muted" numberOfLines={2}>
                  {item.reason}
                </AppText>
              ) : null}
            </Card>
          )}
        />
      )}
    </View>
  );
}
