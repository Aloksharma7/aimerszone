import { Feather } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { InputField } from '@/components/ui/input';
import { ChipTabs } from '@/components/ui/segmented-control';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { TICKET_PRIORITY_LABEL, TICKET_PRIORITY_TONE, TICKET_STATUS_LABEL, TICKET_STATUS_TONE } from '@/components/support/ticket-badges';
import { useSupportInboxTicketsQuery } from '@/hooks/use-support-inbox';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { formatDate } from '@/lib/data/format';
import type { SupportInboxTicketSummary } from '@/types/lms';

const STATUS_OPTIONS = ['All', 'Open', 'Pending', 'Resolved', 'Closed'] as const;
type StatusOption = (typeof STATUS_OPTIONS)[number];

const STATUS_TO_QUERY: Record<StatusOption, string> = {
  All: '',
  Open: 'open',
  Pending: 'pending',
  Resolved: 'resolved',
  Closed: 'closed',
};

/** Debounces the raw text input the same way `(staff)/accounting/payments/index.tsx` does. */
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function StatCell({ label, value, tone }: { label: string; value: string | number; tone?: 'warning' }) {
  return (
    <View className="flex-1 items-center justify-center px-2 py-3">
      <AppText variant="heading" numeric className={tone === 'warning' ? 'text-warning-700 dark:text-warning-500' : undefined}>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5 text-center">
        {label}
      </AppText>
    </View>
  );
}

/**
 * Support ticket inbox. `GET /support/tickets`
 * (`Support\TicketController::index()`), `support.view`-gated, a completely
 * separate route group and feature from Accounting — search + status
 * filterable, non-paginated (backend caps at `perPage(100)`, no page
 * param), so this is a plain `useQuery` refetching per filter combination
 * rather than `useInfiniteQuery`. The backend's own sort order
 * (open→pending→resolved→closed, oldest first within each) is intentional
 * and is rendered as-is — never re-sorted client-side. `waiting_over_2_days`
 * gets a warning-tone stat since those are the specifically neglected
 * tickets, mirroring how the Refunds list calls out its own `exceptions`.
 */
export default function SupportInboxScreen() {
  const router = useRouter();
  const { textMuted } = useThemeColors();
  const [search, setSearch] = useState('');
  const [statusOption, setStatusOption] = useState<StatusOption>('All');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const tickets = useSupportInboxTicketsQuery({ search: debouncedSearch, status: STATUS_TO_QUERY[statusOption] });

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Support inbox" onBack={() => router.back()} />

      <View className="px-5 pb-3 pt-4">
        <InputField
          placeholder="Search reference, subject, or student"
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          autoCorrect={false}
        />
      </View>
      <ChipTabs options={[...STATUS_OPTIONS]} value={statusOption} onChange={(value) => setStatusOption(value as StatusOption)} className="mb-3" />

      {tickets.isPending ? (
        <View style={{ gap: 12 }} className="px-5">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : tickets.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {tickets.error.message}
          </AppText>
          <Button label="Try again" onPress={() => tickets.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<SupportInboxTicketSummary>
          data={tickets.data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={
            <View className="mb-4 flex-row items-stretch rounded-md border border-border bg-surface">
              <StatCell label="Open" value={tickets.data.metrics.open} />
              <View className="w-px bg-border" />
              <StatCell label="Pending" value={tickets.data.metrics.pending} />
              <View className="w-px bg-border" />
              <StatCell label="Resolved this month" value={tickets.data.metrics.resolvedMonth} />
              <View className="w-px bg-border" />
              <StatCell
                label="Waiting 2+ days"
                value={tickets.data.metrics.waitingOver2Days}
                tone={tickets.data.metrics.waitingOver2Days > 0 ? 'warning' : undefined}
              />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="inbox"
              title="No tickets found"
              description={debouncedSearch || statusOption !== 'All' ? 'Try a different search term or filter.' : 'Tickets students raise will show up here.'}
              action={debouncedSearch || statusOption !== 'All' ? { label: 'Clear filters', onPress: () => { setSearch(''); setStatusOption('All'); } } : undefined}
            />
          }
          renderItem={({ item }) => (
            <Card variant="standard" onPress={() => router.push(`/(staff)/support/${item.id}` as never)}>
              <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
                <View className="flex-1">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.subject}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                    {item.reference} · {item.studentName}
                  </AppText>
                </View>
                <StatusPill label={TICKET_STATUS_LABEL[item.status]} tone={TICKET_STATUS_TONE[item.status]} />
              </View>
              <View className="mt-2 flex-row items-center justify-between">
                <View className="flex-row items-center" style={{ gap: 8 }}>
                  <StatusPill label={TICKET_PRIORITY_LABEL[item.priority]} tone={TICKET_PRIORITY_TONE[item.priority]} />
                  <View className="flex-row items-center" style={{ gap: 4 }}>
                    <Feather name="message-circle" size={12} color={textMuted} />
                    <AppText variant="caption" numeric>
                      {item.messageCount}
                    </AppText>
                  </View>
                </View>
                <AppText variant="caption" numeric>
                  {formatDate(item.updatedAt)}
                </AppText>
              </View>
            </Card>
          )}
        />
      )}
    </View>
  );
}
