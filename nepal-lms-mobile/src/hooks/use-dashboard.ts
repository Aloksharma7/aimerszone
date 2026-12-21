import { useQuery } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapDashboard } from '@/lib/data/adapters';
import { fetchDashboardSummary } from '@/lib/data/student';
import type { Dashboard } from '@/types/lms';

/**
 * Query-key ownership lives here, not inline at call sites
 * (CODING-STANDARDS.md's state-management rules). This is the reference
 * pattern for every other `use<Noun>Query` hook the next phase adds:
 * 1. `lib/data/<area>.ts` exports a plain async function wrapping `apiFetch`.
 * 2. This file wraps it in `useQuery`, mapping the raw `Api*` response
 *    through `adapters.ts` before it ever reaches a component.
 * 3. The component only ever sees the mapped domain type and TanStack
 *    Query's `{ data, isPending, isError, error }` tri-state — see
 *    `src/app/(student)/(tabs)/index.tsx` for the loading/error/empty
 *    rendering convention this pairs with.
 */
export const dashboardQueryKeys = {
  summary: ['dashboard', 'summary'] as const,
};

export function useDashboardQuery() {
  return useQuery<Dashboard, NormalizedApiError>({
    queryKey: dashboardQueryKeys.summary,
    queryFn: async () => {
      const response = await fetchDashboardSummary();
      return mapDashboard(response.data);
    },
  });
}
