import { useQuery } from '@tanstack/react-query';

import type { NormalizedApiError } from '@/lib/api/contracts';
import { mapAdminTeacher } from '@/lib/data/adapters';
import { fetchAdminTeachers } from '@/lib/data/admin';
import type { AdminTeacher } from '@/types/lms';

export const adminTeacherQueryKeys = {
  list: ['admin', 'teachers', 'list'] as const,
};

/** `GET /admin/teachers` — flat list (see `fetchAdminTeachers()`'s comment on the 100-teacher page-size ceiling), used only by the batch form's teacher picker. */
export function useAdminTeachersQuery() {
  return useQuery<AdminTeacher[], NormalizedApiError>({
    queryKey: adminTeacherQueryKeys.list,
    queryFn: async () => (await fetchAdminTeachers()).data.map(mapAdminTeacher),
  });
}
