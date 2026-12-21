import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminCourse, mapAdminCourseThumbnailUrl } from '@/lib/data/adapters';
import {
  archiveAdminCourse,
  createAdminCourse,
  deleteAdminCourseThumbnail,
  fetchAdminCourse,
  fetchAdminCourses,
  restoreAdminCourse,
  updateAdminCourse,
  uploadAdminCourseThumbnail,
  type FetchAdminCoursesParams,
  type UpsertAdminCoursePayload,
} from '@/lib/data/admin';
import type { AdminCourse, AdminCourseCreateResult, AdminCourseUpdateResult } from '@/types/lms';

export const adminCourseQueryKeys = {
  list: (q: string, status: string, categoryId: string) => ['admin', 'courses', 'list', q, status, categoryId] as const,
  detail: (courseId: string) => ['admin', 'courses', 'detail', courseId] as const,
};

/**
 * `GET /admin/courses` — searchable (`q`), status- and category-filterable,
 * paginated. All three filters are part of the query key so changing any
 * of them starts its own fresh paged result rather than appending onto a
 * stale one, same pattern as `useAdminUsersQuery`.
 */
export function useAdminCoursesQuery(q: string, status: string, categoryId: string) {
  return useInfiniteQuery<
    { items: AdminCourse[]; nextPage: number | null },
    NormalizedApiError,
    InfiniteData<{ items: AdminCourse[]; nextPage: number | null }>,
    ReturnType<typeof adminCourseQueryKeys.list>,
    number
  >({
    queryKey: adminCourseQueryKeys.list(q, status, categoryId),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetchAdminCourses({
        q: q || undefined,
        status: (status || undefined) as FetchAdminCoursesParams['status'],
        categoryId: categoryId || undefined,
        page: pageParam,
      });
      return {
        items: response.data.map(mapAdminCourse),
        nextPage: response.meta.current_page < response.meta.last_page ? response.meta.current_page + 1 : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
}

export function useAdminCourseQuery(courseId: string | undefined) {
  return useQuery<AdminCourse, NormalizedApiError>({
    queryKey: adminCourseQueryKeys.detail(courseId ?? ''),
    queryFn: async () => mapAdminCourse((await fetchAdminCourse(courseId as string)).data),
    enabled: Boolean(courseId),
  });
}

/** `POST /admin/courses` — invalidates every courses list so the new course shows up wherever it's currently being browsed. */
export function useCreateAdminCourseMutation() {
  const queryClient = useQueryClient();
  return useMutation<AdminCourseCreateResult, NormalizedApiError, UpsertAdminCoursePayload>({
    mutationFn: async (payload) => (await createAdminCourse(payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses', 'list'] });
    },
  });
}

/** `PATCH /admin/courses/{course}` — only the fields the caller actually passes are sent (see `UpsertAdminCoursePayload`'s `undefined`-drops-the-key behavior). */
export function useUpdateAdminCourseMutation(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation<AdminCourseUpdateResult, NormalizedApiError, UpsertAdminCoursePayload>({
    mutationFn: async (payload) => (await updateAdminCourse(courseId, payload)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminCourseQueryKeys.detail(courseId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses', 'list'] });
    },
  });
}

/** `POST /admin/courses/{course}/thumbnail` — multipart; needs an existing course id, so only usable once a course has been created. */
export function useUploadAdminCourseThumbnailMutation(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ thumbnailUrl: string | undefined }, NormalizedApiError, { uri: string; fileName: string; mimeType: string }>({
    mutationFn: async ({ uri, fileName, mimeType }) => {
      const response = await uploadAdminCourseThumbnail(courseId, uri, fileName, mimeType);
      return { thumbnailUrl: mapAdminCourseThumbnailUrl(response.data) };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminCourseQueryKeys.detail(courseId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses', 'list'] });
    },
  });
}

/** `DELETE /admin/courses/{course}/thumbnail`. */
export function useDeleteAdminCourseThumbnailMutation(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, void>({
    mutationFn: async () => deleteAdminCourseThumbnail(courseId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminCourseQueryKeys.detail(courseId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses', 'list'] });
    },
  });
}

/** `DELETE /admin/courses/{course}` — archive, not a real delete. `409 course_in_use` / `course_has_open_batches`. */
export function useArchiveAdminCourseMutation(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, void>({
    mutationFn: async () => archiveAdminCourse(courseId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
    },
  });
}

/**
 * `POST /admin/courses/{course}/restore`. Unlike the other course
 * mutations above, this takes the course id as the mutate *argument*
 * rather than a hook parameter — its only real caller is the Courses
 * list's "Archived" filter, restoring whichever row's button was tapped,
 * not a single bound course. (`show()`/`update()`/`destroy()` all resolve
 * against the non-trashed scope, so an archived course's own detail
 * screen 404s before a restore button placed there could ever be reached
 * — restoring only makes sense from the list.)
 */
export function useRestoreAdminCourseMutation() {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, NormalizedApiError, string>({
    mutationFn: async (courseId) => restoreAdminCourse(courseId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
    },
  });
}
