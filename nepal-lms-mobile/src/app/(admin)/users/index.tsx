import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChipTabs } from '@/components/ui/segmented-control';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useAdminUsersQuery } from '@/hooks/use-admin-users';
import type { AdminRole, AdminUserStatus, AdminUserSummary } from '@/types/lms';

const ROLE_OPTIONS = ['All', 'Student', 'Teacher', 'Staff', 'Admin', 'Super Admin'] as const;
type RoleOption = (typeof ROLE_OPTIONS)[number];

const ROLE_TO_QUERY: Record<RoleOption, string> = {
  All: '',
  Student: 'student',
  Teacher: 'teacher',
  Staff: 'staff',
  Admin: 'admin',
  'Super Admin': 'super_admin',
};

const QUERY_TO_ROLE_OPTION: Record<string, RoleOption> = {
  student: 'Student',
  teacher: 'Teacher',
  staff: 'Staff',
  admin: 'Admin',
  super_admin: 'Super Admin',
};

const STATUS_OPTIONS = ['All', 'Active', 'Suspended', 'Pending'] as const;
type StatusOption = (typeof STATUS_OPTIONS)[number];

const STATUS_TO_QUERY: Record<StatusOption, string> = {
  All: '',
  Active: 'active',
  Suspended: 'suspended',
  Pending: 'pending',
};

const STATUS_TONE: Record<AdminUserStatus, StatusTone> = {
  active: 'success',
  suspended: 'danger',
  pending: 'warning',
};

const STATUS_LABEL: Record<AdminUserStatus, string> = {
  active: 'Active',
  suspended: 'Suspended',
  pending: 'Pending',
};

const ROLE_LABEL: Record<AdminRole, string> = {
  student: 'Student',
  teacher: 'Teacher',
  staff: 'Staff',
  admin: 'Admin',
  super_admin: 'Super Admin',
};

/** Debounces the raw text input so a keystroke doesn't fire a new `GET /admin/users?q=` request on every character. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * Users list — `GET /admin/users` (`Admin\UserController::index()`),
 * searchable (`?q=`), role- and status-filterable, paginated via
 * `FlashList` + `useInfiniteQuery`. Mirrors the Staff Students list's
 * structure (`(staff)/students/index.tsx`) with a second filter dimension
 * (role) added, since Admin manages every role, not just students.
 */
export default function AdminUsersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const [search, setSearch] = useState('');
  const [roleOption, setRoleOption] = useState<RoleOption>(() => QUERY_TO_ROLE_OPTION[params.role ?? ''] ?? 'All');
  const [statusOption, setStatusOption] = useState<StatusOption>('All');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const users = useAdminUsersQuery(debouncedSearch, ROLE_TO_QUERY[roleOption], STATUS_TO_QUERY[statusOption]);

  const rows = useMemo(() => users.data?.pages.flatMap((page) => page.items) ?? [], [users.data]);

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Users" onBack={() => router.back()} />

      <View className="px-5 pb-3 pt-4">
        <InputField placeholder="Search by name, email, or mobile" value={search} onChangeText={setSearch} returnKeyType="search" autoCorrect={false} />
      </View>
      <ChipTabs options={[...ROLE_OPTIONS]} value={roleOption} onChange={(value) => setRoleOption(value as RoleOption)} className="mb-2" />
      <ChipTabs options={[...STATUS_OPTIONS]} value={statusOption} onChange={(value) => setStatusOption(value as StatusOption)} className="mb-3" />

      {users.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : users.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {users.error.message}
          </AppText>
          <Button label="Try again" onPress={() => users.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="users"
          title="No users found"
          description={debouncedSearch || roleOption !== 'All' || statusOption !== 'All' ? 'Try a different search or filter.' : 'Accounts you create will show up here.'}
          action={debouncedSearch ? { label: 'Clear search', onPress: () => setSearch('') } : undefined}
        />
      ) : (
        <FlashList<AdminUserSummary>
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 96 }}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (users.hasNextPage && !users.isFetchingNextPage) void users.fetchNextPage();
          }}
          ListFooterComponent={users.isFetchingNextPage ? <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} /> : null}
          renderItem={({ item }) => (
            <ListRow
              title={item.name}
              subtitle={item.email ?? item.mobile ?? ROLE_LABEL[item.primaryRole]}
              trailing={
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <StatusPill label={STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />
                  <AppText variant="caption">{ROLE_LABEL[item.primaryRole]}</AppText>
                </View>
              }
              onPress={() => router.push(`/(admin)/users/${item.id}` as never)}
            />
          )}
        />
      )}

      <Fab accessibilityLabel="New user" onPress={() => router.push('/(admin)/users/new' as never)} />
    </View>
  );
}
