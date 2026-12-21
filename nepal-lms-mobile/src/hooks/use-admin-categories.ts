import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminCategory } from '@/lib/data/adapters';
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  updateAdminCategory,
  type UpsertAdminCategoryPayload,
} from '@/lib/data/admin';
import type { AdminCategory } from '@/types/lms';

export const adminCategoryQueryKeys = {
  list: ['admin', 'categories', 'list'] as const,
};

/** `GET /admin/categories` — flat, unpaginated; includes inactive categories (the public catalogue endpoint hides them). */
export function useAdminCategoriesQuery() {
  return useQuery<AdminCategory[], NormalizedApiError>({
    queryKey: adminCategoryQueryKeys.list,
    queryFn: async () => (await fetchAdminCategories()).data.map(mapAdminCategory),
  });
}

/** `POST /admin/categories`. */
export function useCreateAdminCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string; name: string; slug: string }, NormalizedApiError, UpsertAdminCategoryPayload>({
    mutationFn: async (payload) => (await createAdminCategory(payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminCategoryQueryKeys.list });
    },
  });
}

/** `PATCH /admin/categories/{category}`. */
export function useUpdateAdminCategoryMutation(categoryId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ id: string; slug: string }, NormalizedApiError, UpsertAdminCategoryPayload>({
    mutationFn: async (payload) => (await updateAdminCategory(categoryId, payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminCategoryQueryKeys.list });
    },
  });
}

/** `DELETE /admin/categories/{category}` — `409 category_in_use` when courses still reference it; the screen disables the button ahead of time using `courseCount` instead of only reacting to this. */
export function useDeleteAdminCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, string>({
    mutationFn: async (categoryId) => deleteAdminCategory(categoryId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminCategoryQueryKeys.list });
    },
  });
}
