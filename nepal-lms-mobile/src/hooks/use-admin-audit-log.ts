import { useInfiniteQuery } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminAuditLogEntry } from '@/lib/data/adapters';
import { fetchAdminAuditLog } from '@/lib/data/admin';
import type { ApiAdminAuditActionGroup } from '@/lib/data/api-dtos';
import type { AdminAuditLogEntry } from '@/types/lms';

export const adminAuditLogQueryKeys = {
  list: (search: string, actionGroup: ApiAdminAuditActionGroup | '') => ['admin', 'audit-log', 'list', search, actionGroup] as const,
};

/**
 * `GET /admin/audit-logs` — searchable, action-group-filterable, paginated.
 * Both filters are part of the query key so changing either starts its own
 * fresh paged result rather than appending onto a stale one, same pattern as
 * `useAdminUsersQuery`.
 */
export function useAdminAuditLogQuery(search: string, actionGroup: ApiAdminAuditActionGroup | '') {
  return useInfiniteQuery<
    { items: AdminAuditLogEntry[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: AdminAuditLogEntry[]; nextPage: number | null }>,
    ReturnType<typeof adminAuditLogQueryKeys.list>,
    number
  >({
    queryKey: adminAuditLogQueryKeys.list(search, actionGroup),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchAdminAuditLog({ search: search || undefined, actionGroup: actionGroup || undefined, page: pageParam });
      return {
        items: response.data.map(mapAdminAuditLogEntry),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}
