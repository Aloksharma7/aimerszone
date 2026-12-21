import { Feather } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { SelectableChip } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useAdminCoursesQuery } from '@/hooks/use-admin-courses';
import { useAdminTeachersQuery } from '@/hooks/use-admin-teachers';
import { DATE_INPUT_REGEX, isValidCalendarDate } from '@/lib/data/datetime-input';
import type { UpsertAdminBatchPayload } from '@/lib/data/admin';
import type { AdminBatch, AdminBatchStatus, AdminCourse } from '@/types/lms';

/**
 * `BatchController::forceDestroy()` (`DELETE /admin/batches/{batch}/
 * permanent`) is deliberately not wired up anywhere in this build — same
 * judgment call as `ADMIN_COURSE_FORCE_DELETE_SCOPE_NOTE` in
 * `admin-course-form.tsx`. It's only ever reachable once a batch has zero
 * enrolments and zero payments, ever, which makes it rare enough — and
 * dangerous enough, no undo — that it isn't worth a button in a mobile
 * admin app. Archive (`destroy()`/`restore()`, wired up on the batch
 * detail screen and list) covers every real day-to-day need.
 */
export const ADMIN_BATCH_FORCE_DELETE_SCOPE_NOTE =
  'forceDestroy() intentionally left unbuilt on mobile — archive covers the real need, and the permanent-delete path is rare and irreversible enough not to deserve screen space here.';

export const ADMIN_BATCH_STATUS_OPTIONS: { value: AdminBatchStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'open', label: 'Open' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' },
];

/** Empty string means "not set" — matches `''`/non-empty being the sentinel `NullableDateField` toggles between. */
const nullableDateSchema = z
  .string()
  .refine((value) => value === '' || (DATE_INPUT_REGEX.test(value) && isValidCalendarDate(value)), 'Use YYYY-MM-DD');

const wholeNumberStringSchema = z.string().trim().regex(/^\d*$/, 'Whole numbers only');

export const adminBatchFormSchema = z
  .object({
    courseId: z.string().min(1, 'Select a course'),
    title: z.string().trim().min(2, 'At least 2 characters').max(160, 'Keep this under 160 characters'),
    // Only ever sent on create — see `AdminBatch`'s header comment on why
    // `payload()` never returns a real value to prefill this with on edit.
    code: z.string().trim().max(40, 'Keep this under 40 characters').optional(),
    teacherIds: z.array(z.string()).min(1, 'Select at least one teacher').max(5, 'Up to 5 teachers'),
    capacity: wholeNumberStringSchema,
    priceNpr: wholeNumberStringSchema,
    scheduleSummary: z.string().trim().max(180, 'Keep this under 180 characters').optional(),
    status: z.enum(['draft', 'open', 'ongoing', 'completed', 'closed', 'cancelled']),
    startDate: nullableDateSchema,
    endDate: nullableDateSchema,
    accessUntilDate: nullableDateSchema,
  })
  .superRefine((values, ctx) => {
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      ctx.addIssue({ code: 'custom', message: 'Must be on or after the start date', path: ['endDate'] });
    }
    if (values.endDate && values.accessUntilDate && values.accessUntilDate < values.endDate) {
      ctx.addIssue({ code: 'custom', message: 'Must be on or after the end date', path: ['accessUntilDate'] });
    }
  });

export type AdminBatchFormValues = z.infer<typeof adminBatchFormSchema>;

/** Maps the backend's snake_case validation field names back onto this form's fields — shared by the New and Edit screens' `catch` blocks. */
export const ADMIN_BATCH_SERVER_FIELD_MAP: Record<string, keyof AdminBatchFormValues> = {
  course_id: 'courseId',
  title: 'title',
  code: 'code',
  status: 'status',
  start_at: 'startDate',
  end_at: 'endDate',
  access_until: 'accessUntilDate',
  schedule_summary: 'scheduleSummary',
  price_npr: 'priceNpr',
  capacity: 'capacity',
  teacher_ids: 'teacherIds',
};

function defaultValuesFor(batch?: AdminBatch): AdminBatchFormValues {
  if (!batch) {
    return {
      courseId: '',
      title: '',
      code: '',
      teacherIds: [],
      capacity: '',
      priceNpr: '',
      scheduleSummary: '',
      status: 'draft',
      startDate: '',
      endDate: '',
      accessUntilDate: '',
    };
  }
  return {
    courseId: batch.courseId,
    title: batch.title,
    code: '',
    teacherIds: batch.teacherIds,
    // `capacity` is `nullable` server-side and cast `null -> 0` by
    // `payload()`, so a real "no cap set" and a real "capacity of zero"
    // (never a valid `min:1` value anyway) read back identically as `0` —
    // both are shown blank here, which is the only one of the two that's
    // ever actually reachable.
    capacity: batch.capacity > 0 ? String(batch.capacity) : '',
    priceNpr: String(batch.priceNpr),
    scheduleSummary: batch.scheduleSummary ?? '',
    status: batch.status,
    startDate: batch.startDate ?? '',
    endDate: batch.endDate ?? '',
    accessUntilDate: batch.accessUntilDate ?? '',
  };
}

export function useAdminBatchForm(batch?: AdminBatch) {
  return useForm<AdminBatchFormValues>({
    resolver: zodResolver(adminBatchFormSchema),
    defaultValues: defaultValuesFor(batch),
  });
}

export type AdminBatchForm = ReturnType<typeof useAdminBatchForm>;

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * A date field that can be genuinely absent — unlike most other date
 * fields in this app (which are always required), `start_at`/`end_at`/
 * `access_until` are all `nullable` server-side. Renders a "Set date"
 * button when empty and a text field + "Clear" affordance once set, so
 * the administrator always has an explicit way to put a batch back into
 * "no date set" rather than that state only being reachable by never
 * touching the field.
 */
function NullableDateField({ form, name, label }: { form: AdminBatchForm; name: 'startDate' | 'endDate' | 'accessUntilDate'; label: string }) {
  const {
    control,
    formState: { errors },
  } = form;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <View>
          <View className="mb-2 flex-row items-center justify-between">
            <AppText variant="label" className="text-text-secondary">
              {label}
            </AppText>
            {field.value ? (
              <Pressable onPress={() => field.onChange('')} hitSlop={8}>
                <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                  Clear
                </AppText>
              </Pressable>
            ) : null}
          </View>
          {field.value ? (
            <InputField
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors[name]?.message}
              placeholder="YYYY-MM-DD"
              maxLength={10}
            />
          ) : (
            <Button label="Set date" variant="secondary" fullWidth={false} onPress={() => field.onChange(todayIso())} />
          )}
        </View>
      )}
    />
  );
}

/**
 * Self-contained "pick one teacher account" checklist — checkbox rows
 * (visual pattern borrowed from `two-factor-screen.tsx`'s recovery-code
 * acknowledgment checkbox), not chips, since more than one can be
 * selected at once and a batch always needs at least one. Fetches
 * `GET /admin/teachers` itself rather than taking the list as a prop —
 * neither `new.tsx` nor `[batchId].tsx` need the teacher list for
 * anything else.
 */
function TeacherChecklist({ form }: { form: AdminBatchForm }) {
  const teachers = useAdminTeachersQuery();
  const {
    control,
    formState: { errors },
  } = form;

  return (
    <View>
      <AppText variant="label" className="mb-2 text-text-secondary">
        Teachers
      </AppText>
      {teachers.isPending ? (
        <ActivityIndicator color={COLORS.accent[600]} style={{ alignSelf: 'flex-start' }} />
      ) : teachers.isError ? (
        <AppText variant="body" className="text-danger-700 dark:text-danger-500">
          {teachers.error.message}
        </AppText>
      ) : teachers.data.length === 0 ? (
        <AppText variant="body" className="text-text-secondary">
          No teacher accounts yet — create one from Users first.
        </AppText>
      ) : (
        <Controller
          control={control}
          name="teacherIds"
          render={({ field }) => (
            <View style={{ gap: 2 }}>
              {teachers.data.map((teacher) => {
                const checked = field.value.includes(teacher.id);
                return (
                  <Pressable
                    key={teacher.id}
                    onPress={() => field.onChange(checked ? field.value.filter((id) => id !== teacher.id) : [...field.value, teacher.id])}
                    className="flex-row items-center py-2"
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                  >
                    <View
                      className={`h-5 w-5 items-center justify-center rounded-xs border-[1.5px] ${
                        checked ? 'border-accent-600 bg-accent-600 dark:border-accent-500 dark:bg-accent-500' : 'border-border-strong'
                      }`}
                    >
                      {checked ? <Feather name="check" size={13} color={COLORS.light.textOnAccent} /> : null}
                    </View>
                    <AppText variant="body" className="ml-3 flex-1">
                      {teacher.name}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          )}
        />
      )}
      {errors.teacherIds ? (
        <AppText variant="caption" className="mt-2 text-danger-700 dark:text-danger-500">
          {errors.teacherIds.message}
        </AppText>
      ) : null}
    </View>
  );
}

function CoursePickerSheet({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (course: AdminCourse) => void;
}) {
  const [query, setQuery] = useState('');
  // `CourseController::index()` has no `?q=` param the way Users/Courses'
  // own list screens rely on — the same `useAdminCoursesQuery` this sheet
  // reuses filters client-side over whatever page is currently loaded,
  // which is enough for a picker (as opposed to the full Courses list,
  // which does have a real server search).
  const courses = useAdminCoursesQuery('', '', '');
  const rows = useMemo(() => {
    const all = courses.data?.pages.flatMap((page) => page.items) ?? [];
    const q = query.trim().toLowerCase();
    return q ? all.filter((course) => course.title.toLowerCase().includes(q)) : all;
  }, [courses.data, query]);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <AppText variant="heading-sm" className="mb-3">
        Select a course
      </AppText>
      <InputField placeholder="Filter by title" value={query} onChangeText={setQuery} autoCorrect={false} containerClassName="mb-3" />
      <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
        {courses.isPending ? (
          <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} />
        ) : courses.isError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {courses.error.message}
          </AppText>
        ) : rows.length === 0 ? (
          <AppText variant="body" className="text-text-secondary">
            No courses found.
          </AppText>
        ) : (
          <View style={{ gap: 8, paddingBottom: 8 }}>
            {rows.map((course) => (
              <Pressable
                key={course.id}
                onPress={() => onSelect(course)}
                className="rounded-sm border border-border px-3 py-3 active:bg-surface-sunken"
              >
                <AppText variant="body-emphasis" numberOfLines={1}>
                  {course.title}
                </AppText>
                <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                  {course.category?.name ?? 'Uncategorized'}
                </AppText>
              </Pressable>
            ))}
            {courses.hasNextPage ? (
              <Button
                label={courses.isFetchingNextPage ? 'Loading…' : 'Load more'}
                variant="secondary"
                onPress={() => void courses.fetchNextPage()}
                loading={courses.isFetchingNextPage}
              />
            ) : null}
          </View>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

function CoursePickerField({ form, initialCourseTitle }: { form: AdminBatchForm; initialCourseTitle?: string }) {
  const [open, setOpen] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState<string | null>(initialCourseTitle ?? null);
  const {
    control,
    formState: { errors },
  } = form;

  return (
    <View>
      <AppText variant="label" className="mb-2 text-text-secondary">
        Course
      </AppText>
      <Controller
        control={control}
        name="courseId"
        render={({ field }) => (
          <>
            <Pressable
              onPress={() => setOpen(true)}
              className="flex-row items-center justify-between rounded-xs border-[1.5px] border-border-strong bg-surface-sunken px-4 py-3"
            >
              {field.value && selectedTitle ? (
                <AppText variant="body" numberOfLines={1} className="flex-1 pr-2">
                  {selectedTitle}
                </AppText>
              ) : (
                <AppText variant="body" className="flex-1 pr-2 text-text-muted">
                  Select a course
                </AppText>
              )}
              <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                {field.value ? 'Change' : 'Select'}
              </AppText>
            </Pressable>
            <CoursePickerSheet
              visible={open}
              onClose={() => setOpen(false)}
              onSelect={(course) => {
                field.onChange(course.id);
                setSelectedTitle(course.title);
                setOpen(false);
              }}
            />
          </>
        )}
      />
      {errors.courseId ? (
        <AppText variant="caption" className="mt-1 text-danger-700 dark:text-danger-500">
          {errors.courseId.message}
        </AppText>
      ) : null}
    </View>
  );
}

export type AdminBatchFormFieldsProps = {
  form: AdminBatchForm;
  /** Only `new.tsx` shows this — see `defaultValuesFor`'s comment on why the edit screen never has a real value to prefill it with. */
  showCodeField?: boolean;
  /** The edit screen already knows its batch's course title (`AdminBatch.courseTitle`) — passed through so the picker shows it before the administrator opens the sheet. */
  initialCourseTitle?: string;
};

/**
 * The fields themselves — rendered inline (inside the caller's own
 * `ScrollView`) by both `(admin)/batches/new.tsx` and
 * `(admin)/batches/[batchId].tsx`, each of which owns its own submit
 * button(s) and top-level form error banner. Mirrors
 * `AdminCourseFormFields`'s shape/conventions exactly.
 */
export function AdminBatchFormFields({ form, showCodeField = false, initialCourseTitle }: AdminBatchFormFieldsProps) {
  const {
    control,
    formState: { errors },
  } = form;

  return (
    <View style={{ gap: 20 }}>
      <CoursePickerField form={form} initialCourseTitle={initialCourseTitle} />

      <Controller
        control={control}
        name="title"
        render={({ field }) => (
          <InputField
            label="Title"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.title?.message}
            maxLength={160}
            placeholder="e.g. Evening Batch — Sep 2026"
          />
        )}
      />

      {showCodeField ? (
        <Controller
          control={control}
          name="code"
          render={({ field }) => (
            <InputField
              label="Code (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.code?.message}
              autoCapitalize="characters"
              maxLength={40}
              placeholder="Auto-generated if left blank"
            />
          )}
        />
      ) : null}

      <TeacherChecklist form={form} />

      <View>
        <AppText variant="label" className="mb-2 text-text-secondary">
          Status
        </AppText>
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {ADMIN_BATCH_STATUS_OPTIONS.map((option) => (
                <SelectableChip
                  key={option.value}
                  label={option.label}
                  selected={field.value === option.value}
                  onPress={() => field.onChange(option.value)}
                />
              ))}
            </View>
          )}
        />
      </View>

      <Controller
        control={control}
        name="capacity"
        render={({ field }) => (
          <InputField
            label="Capacity (optional)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.capacity?.message}
            keyboardType="number-pad"
            maxLength={5}
            placeholder="No limit if left blank"
          />
        )}
      />

      <Controller
        control={control}
        name="priceNpr"
        render={({ field }) => (
          <InputField
            label="Price override (NPR, optional)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.priceNpr?.message}
            keyboardType="number-pad"
            maxLength={8}
            placeholder="Uses the course price if left blank"
          />
        )}
      />

      <Controller
        control={control}
        name="scheduleSummary"
        render={({ field }) => (
          <InputField
            label="Schedule (optional)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.scheduleSummary?.message}
            multiline
            maxLength={180}
            placeholder="e.g. Sun/Tue/Thu, 6:00–7:30 PM"
          />
        )}
      />

      <NullableDateField form={form} name="startDate" label="Start date" />
      <NullableDateField form={form} name="endDate" label="End date" />
      <NullableDateField form={form} name="accessUntilDate" label="Access until" />
    </View>
  );
}

/** Converts the form's all-string values into the shaped payload `useCreateAdminBatchMutation`/`useUpdateAdminBatchMutation` expect — every field included, for a full create. Blank optional/nullable fields become `undefined` (not sent) here; `adminBatchFormDirtyPayload` below is what turns a dirtied-to-blank field into an explicit `null` (clear it). */
export function adminBatchFormValuesToPayload(values: AdminBatchFormValues): UpsertAdminBatchPayload {
  return {
    courseId: values.courseId,
    title: values.title.trim(),
    code: values.code?.trim() || undefined,
    status: values.status,
    startAt: values.startDate.trim() || undefined,
    endAt: values.endDate.trim() || undefined,
    accessUntil: values.accessUntilDate.trim() || undefined,
    scheduleSummary: values.scheduleSummary?.trim() || undefined,
    priceNpr: values.priceNpr.trim() !== '' ? Number(values.priceNpr) : undefined,
    capacity: values.capacity.trim() !== '' ? Number(values.capacity) : undefined,
    teacherIds: values.teacherIds,
  };
}

/**
 * The Edit screen's "Save changes" — like `adminCourseFormDirtyPayload`,
 * only fields the administrator actually touched are sent.
 */
export function adminBatchFormDirtyPayload(
  values: AdminBatchFormValues,
  dirtyFields: Partial<Record<keyof AdminBatchFormValues, unknown>>,
): UpsertAdminBatchPayload {
  const full = adminBatchFormValuesToPayload(values);
  const partial: UpsertAdminBatchPayload = {};
  if (dirtyFields.courseId) partial.courseId = full.courseId;
  if (dirtyFields.title) partial.title = full.title;
  if (dirtyFields.code) partial.code = full.code ?? null;
  if (dirtyFields.status) partial.status = full.status;
  if (dirtyFields.startDate) partial.startAt = full.startAt ?? null;
  if (dirtyFields.endDate) partial.endAt = full.endAt ?? null;
  if (dirtyFields.accessUntilDate) partial.accessUntil = full.accessUntil ?? null;
  if (dirtyFields.scheduleSummary) partial.scheduleSummary = full.scheduleSummary ?? null;
  // Unlike `capacity`/`code`/etc., `price_npr` is NOT `nullable` server-side
  // (a plain required integer, just `sometimes`) — dropping the key
  // (`full.priceNpr` is `undefined` when blanked) would silently leave the
  // old price in place instead of resetting it, so a dirtied-to-blank
  // field sends an explicit `0` here rather than `full.priceNpr`.
  if (dirtyFields.priceNpr) partial.priceNpr = values.priceNpr.trim() !== '' ? Number(values.priceNpr) : 0;
  if (dirtyFields.capacity) partial.capacity = full.capacity ?? null;
  if (dirtyFields.teacherIds) partial.teacherIds = full.teacherIds;
  return partial;
}
