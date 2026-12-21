import { zodResolver } from '@hookform/resolvers/zod';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import type { Control } from 'react-hook-form';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip, StatusPill, type StatusTone } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { InputField } from '@/components/ui/input';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import {
  useAdminAnnouncementsQuery,
  useCreateAdminAnnouncementMutation,
  useDeleteAdminAnnouncementMutation,
} from '@/hooks/use-admin-announcements';
import { useAdminBatchesQuery } from '@/hooks/use-admin-batches';
import { useAdminCoursesQuery } from '@/hooks/use-admin-courses';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { combineDateTimeToIso, DATE_INPUT_REGEX, isValidCalendarDate, TIME_INPUT_REGEX } from '@/lib/data/datetime-input';
import { formatDate, formatTime } from '@/lib/data/format';
import type { AdminAnnouncement, AdminAnnouncementStatus, AdminBatch, AdminCourse } from '@/types/lms';

/** `App\Enums\AnnouncementAudience::values()`. */
const AUDIENCES = [
  { value: 'all', label: 'Everyone' },
  { value: 'course', label: 'Course' },
  { value: 'batch', label: 'Batch' },
  { value: 'role', label: 'Role' },
] as const;

const CHANNELS = [
  { value: 'portal', label: 'Portal' },
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'whatsapp', label: 'WhatsApp' },
] as const;

/** `App\Enums\RoleKey::values()` — chip-select, not free text. */
const ROLES = [
  { value: 'student', label: 'Student' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admin' },
  { value: 'super_admin', label: 'Super Admin' },
] as const;

const STATUS_TONE: Record<AdminAnnouncementStatus, StatusTone> = {
  draft: 'info',
  scheduled: 'warning',
  published: 'success',
  archived: 'info',
};

const schema = z
  .object({
    title: z.string().trim().min(3, 'At least 3 characters').max(180, 'Keep this under 180 characters'),
    summary: z.string().trim().max(500, 'Keep this under 500 characters').optional(),
    body: z.string().trim().min(3, 'Required').max(20000, 'Keep this under 20,000 characters'),
    audience: z.enum(['all', 'course', 'batch', 'role']),
    courseId: z.string().optional(),
    batchId: z.string().optional(),
    roleKey: z.string().optional(),
    channel: z.enum(['portal', 'email', 'sms', 'whatsapp']),
    scheduleEnabled: z.boolean(),
    publishDate: z.string(),
    publishTime: z.string(),
    pinned: z.boolean(),
    link: z.string().trim().max(255, 'Keep this under 255 characters').optional(),
  })
  .superRefine((values, ctx) => {
    if (values.audience === 'course' && !values.courseId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Select a course', path: ['courseId'] });
    }
    if (values.audience === 'batch' && !values.batchId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Select a batch', path: ['batchId'] });
    }
    if (values.audience === 'role' && !values.roleKey) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Select a role', path: ['roleKey'] });
    }
    if (values.scheduleEnabled) {
      if (!DATE_INPUT_REGEX.test(values.publishDate) || !isValidCalendarDate(values.publishDate)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a real date', path: ['publishDate'] });
      }
      if (!TIME_INPUT_REGEX.test(values.publishTime)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Use 24-hour HH:mm', path: ['publishTime'] });
      }
    }
  });
type FormValues = z.infer<typeof schema>;

/** Maps the server's snake_case validation field names back onto this form's fields. */
const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  title: 'title',
  summary: 'summary',
  body: 'body',
  audience: 'audience',
  course_id: 'courseId',
  batch_id: 'batchId',
  role_key: 'roleKey',
  channel: 'channel',
  publish_at: 'publishDate',
  link: 'link',
};

const EMPTY_FORM: FormValues = {
  title: '',
  summary: '',
  body: '',
  audience: 'all',
  courseId: '',
  batchId: '',
  roleKey: '',
  channel: 'portal',
  scheduleEnabled: false,
  publishDate: '',
  publishTime: '',
  pinned: false,
  link: '',
};

/** An ISO datetime shows as a formatted date+time; the backend's own literal fallback strings ("Not scheduled" / "None scheduled") pass through unchanged. */
function formatScheduleValue(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${formatDate(value)} · ${formatTime(value)}`;
}

/**
 * Announcements — a single flat screen, composer above a history list,
 * same shape as Categories/FAQs. `GET /admin/announcements`
 * (`Admin\AnnouncementController::index()`) is unpaginated (capped at 100
 * server-side) but still rendered through `FlashList` per this build's
 * "FlashList for growable lists" convention.
 *
 * `status` is the field a real, previously-shipped bug silently dropped
 * (unvalidated server-side, so the composer's "Save draft" button had no
 * effect and every save published or scheduled immediately) — Save draft
 * and Publish/Schedule below are two distinct actions that each send the
 * correct `status` explicitly, never left to default.
 *
 * Editing an existing announcement is intentionally not wired up here:
 * `update()` only ever accepts `title`/`summary`/`body`/`pinned`/`status`
 * (never audience/channel/schedule), which doesn't fit this composer's
 * single shared form without a second, differently-shaped edit mode: out
 * of scope for this build, same "list + delete, no full edit" judgment
 * call as this screen's `formatScheduleValue` fallback for the
 * non-ISO literal labels the backend sends.
 */
export default function AdminAnnouncementsScreen() {
  const router = useRouter();
  const announcements = useAdminAnnouncementsQuery();
  const createAnnouncement = useCreateAdminAnnouncementMutation();
  const deleteAnnouncement = useDeleteAdminAnnouncementMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<'draft' | 'published' | null>(null);
  const [selectedCourseTitle, setSelectedCourseTitle] = useState<string | null>(null);
  const [selectedBatchTitle, setSelectedBatchTitle] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY_FORM });

  const audience = watch('audience');
  const scheduleEnabled = watch('scheduleEnabled');

  function resetForm() {
    setFormError(null);
    setSelectedCourseTitle(null);
    setSelectedBatchTitle(null);
    reset(EMPTY_FORM);
  }

  function submit(status: 'draft' | 'published') {
    return handleSubmit(async (values) => {
      setFormError(null);
      setPendingStatus(status);
      try {
        await createAnnouncement.mutateAsync({
          title: values.title,
          summary: values.summary || undefined,
          body: values.body,
          audience: values.audience,
          courseId: values.courseId || undefined,
          batchId: values.batchId || undefined,
          roleKey: values.roleKey || undefined,
          channel: values.channel,
          status,
          publishAt: values.scheduleEnabled ? combineDateTimeToIso(values.publishDate, values.publishTime) : undefined,
          pinned: values.pinned,
          link: values.link || undefined,
        });
        showToast(status === 'draft' ? 'Draft saved.' : 'Announcement sent.', 'success');
        resetForm();
      } catch (error) {
        const apiError = error as NormalizedApiError;
        if (apiError.code === 'validation_failed' && apiError.validation) {
          for (const [serverField, messages] of Object.entries(apiError.validation)) {
            const formField = SERVER_FIELD_MAP[serverField];
            if (formField && messages[0]) setError(formField, { message: messages[0] });
          }
          return;
        }
        setFormError(apiError.message);
      } finally {
        setPendingStatus(null);
      }
    })();
  }

  function handleDelete(announcement: AdminAnnouncement) {
    Alert.alert('Delete this announcement?', announcement.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingId(announcement.id);
          try {
            const result = await deleteAnnouncement.mutateAsync(announcement.id);
            showToast(result.message, 'success');
          } catch (error) {
            showToast((error as NormalizedApiError).message, 'danger');
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  }

  const saving = createAnnouncement.isPending;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Announcements" onBack={() => router.back()} />

      {announcements.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : announcements.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {announcements.error.message}
          </AppText>
          <Button label="Try again" onPress={() => announcements.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<AdminAnnouncement>
          data={announcements.data.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={
            <>
              <View className="mb-4 flex-row flex-wrap" style={{ gap: 12 }}>
                <MetricCell label="Published this month" value={String(announcements.data.metrics.publishedMonth)} />
                <MetricCell label="Scheduled" value={String(announcements.data.metrics.scheduled)} />
                <MetricCell label="Delivery rate" value={`${announcements.data.metrics.deliveryRatePercent}%`} wide />
              </View>

              <Card variant="hero" className="mb-4">
                <AppText variant="heading-sm" className="mb-4">
                  New announcement
                </AppText>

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
                      maxLength={180}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="summary"
                  render={({ field }) => (
                    <InputField
                      containerClassName="mt-4"
                      label="Summary (optional)"
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      error={errors.summary?.message}
                      maxLength={500}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="body"
                  render={({ field }) => (
                    <InputField
                      containerClassName="mt-4"
                      label="Body"
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      error={errors.body?.message}
                      multiline
                      maxLength={20000}
                    />
                  )}
                />

                <View className="mt-4">
                  <AppText variant="label" className="mb-2 text-text-secondary">
                    Audience
                  </AppText>
                  <Controller
                    control={control}
                    name="audience"
                    render={({ field }) => (
                      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                        {AUDIENCES.map((option) => (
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

                {audience === 'course' ? (
                  <View className="mt-4">
                    <CoursePickerField
                      control={control}
                      error={errors.courseId?.message}
                      selectedTitle={selectedCourseTitle}
                      onSelected={setSelectedCourseTitle}
                    />
                  </View>
                ) : null}

                {audience === 'batch' ? (
                  <View className="mt-4">
                    <BatchPickerField
                      control={control}
                      error={errors.batchId?.message}
                      selectedTitle={selectedBatchTitle}
                      onSelected={setSelectedBatchTitle}
                    />
                  </View>
                ) : null}

                {audience === 'role' ? (
                  <View className="mt-4">
                    <AppText variant="label" className="mb-2 text-text-secondary">
                      Role
                    </AppText>
                    <Controller
                      control={control}
                      name="roleKey"
                      render={({ field }) => (
                        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                          {ROLES.map((role) => (
                            <SelectableChip
                              key={role.value}
                              label={role.label}
                              selected={field.value === role.value}
                              onPress={() => field.onChange(role.value)}
                            />
                          ))}
                        </View>
                      )}
                    />
                    {errors.roleKey ? (
                      <AppText variant="caption" className="mt-2 text-danger-700 dark:text-danger-500">
                        {errors.roleKey.message}
                      </AppText>
                    ) : null}
                  </View>
                ) : null}

                <View className="mt-4">
                  <AppText variant="label" className="mb-2 text-text-secondary">
                    Channel
                  </AppText>
                  <Controller
                    control={control}
                    name="channel"
                    render={({ field }) => (
                      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                        {CHANNELS.map((option) => (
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

                <View className="mt-4">
                  <AppText variant="label" className="mb-2 text-text-secondary">
                    Delivery
                  </AppText>
                  <Controller
                    control={control}
                    name="scheduleEnabled"
                    render={({ field }) => (
                      <View className="flex-row" style={{ gap: 8 }}>
                        <SelectableChip label="Publish immediately" selected={!field.value} onPress={() => field.onChange(false)} />
                        <SelectableChip label="Schedule for later" selected={field.value} onPress={() => field.onChange(true)} />
                      </View>
                    )}
                  />
                </View>

                {scheduleEnabled ? (
                  <View className="mt-3 flex-row" style={{ gap: 10 }}>
                    <Controller
                      control={control}
                      name="publishDate"
                      render={({ field }) => (
                        <InputField
                          containerClassName="flex-1"
                          label="Date"
                          value={field.value}
                          onChangeText={field.onChange}
                          onBlur={field.onBlur}
                          error={errors.publishDate?.message}
                          placeholder="YYYY-MM-DD"
                        />
                      )}
                    />
                    <Controller
                      control={control}
                      name="publishTime"
                      render={({ field }) => (
                        <InputField
                          containerClassName="w-24"
                          label="Time"
                          value={field.value}
                          onChangeText={field.onChange}
                          onBlur={field.onBlur}
                          error={errors.publishTime?.message}
                          placeholder="HH:mm"
                        />
                      )}
                    />
                  </View>
                ) : null}

                <Controller
                  control={control}
                  name="link"
                  render={({ field }) => (
                    <InputField
                      containerClassName="mt-4"
                      label="Link (optional)"
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      error={errors.link?.message}
                      autoCapitalize="none"
                      placeholder="https://…"
                      maxLength={255}
                    />
                  )}
                />

                <View className="mt-4">
                  <AppText variant="label" className="mb-2 text-text-secondary">
                    Pin to top
                  </AppText>
                  <Controller
                    control={control}
                    name="pinned"
                    render={({ field }) => (
                      <View className="flex-row" style={{ gap: 8 }}>
                        <SelectableChip label="Pinned" selected={field.value} onPress={() => field.onChange(true)} />
                        <SelectableChip label="Not pinned" selected={!field.value} onPress={() => field.onChange(false)} />
                      </View>
                    )}
                  />
                </View>

                {formError ? (
                  <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
                    {formError}
                  </AppText>
                ) : null}

                <View className="mt-5 flex-row" style={{ gap: 10 }}>
                  <Button
                    label="Save draft"
                    variant="secondary"
                    fullWidth={false}
                    className="flex-1"
                    onPress={() => submit('draft')}
                    loading={saving && pendingStatus === 'draft'}
                    disabled={saving && pendingStatus !== 'draft'}
                  />
                  <Button
                    label={scheduleEnabled ? 'Schedule' : 'Publish'}
                    fullWidth={false}
                    className="flex-1"
                    onPress={() => submit('published')}
                    loading={saving && pendingStatus === 'published'}
                    disabled={saving && pendingStatus !== 'published'}
                  />
                </View>
              </Card>

              <AppText variant="heading" className="mb-3">
                History
              </AppText>
            </>
          }
          ListEmptyComponent={<EmptyState icon="bell" title="No announcements yet" description="Create your first announcement above." />}
          renderItem={({ item }) => (
            <Card variant="standard">
              <View className="flex-row items-start justify-between">
                <AppText variant="body-emphasis" className="flex-1 pr-3" numberOfLines={2}>
                  {item.title}
                </AppText>
                <StatusPill label={item.status} tone={STATUS_TONE[item.status]} />
              </View>
              <AppText variant="caption" className="mt-1">
                {item.audienceLabel} · {item.channelLabel}
              </AppText>
              <AppText variant="caption" className="mt-0.5 text-text-secondary">
                By {item.authorName} · {formatScheduleValue(item.scheduledLabel)}
              </AppText>
              <View className="mt-3">
                <Button
                  label="Delete"
                  variant="destructive-outline"
                  fullWidth={false}
                  loading={deletingId === item.id}
                  onPress={() => handleDelete(item)}
                />
              </View>
            </Card>
          )}
        />
      )}
    </View>
  );
}

function MetricCell({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <View
      className="items-start justify-center rounded-md border border-border bg-surface px-4 py-3"
      style={{ flexBasis: wide ? '100%' : '47%', flexGrow: 1 }}
    >
      <AppText variant="heading-sm" numeric>
        {value}
      </AppText>
      <AppText variant="caption" className="mt-0.5">
        {label}
      </AppText>
    </View>
  );
}

/**
 * `CourseController::index()` has no server `?q=` search the way the
 * standalone Courses list relies on for this exact hook — this sheet
 * filters client-side over whatever page is currently loaded, same
 * judgment call `admin-batch-form.tsx`'s own `CoursePickerSheet` makes.
 */
function CoursePickerField({
  control,
  error,
  selectedTitle,
  onSelected,
}: {
  control: Control<FormValues>;
  error?: string;
  selectedTitle: string | null;
  onSelected: (title: string) => void;
}) {
  const [open, setOpen] = useState(false);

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
                onSelected(course.title);
                setOpen(false);
              }}
            />
          </>
        )}
      />
      {error ? (
        <AppText variant="caption" className="mt-1 text-danger-700 dark:text-danger-500">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

function CoursePickerSheet({ visible, onClose, onSelect }: { visible: boolean; onClose: () => void; onSelect: (course: AdminCourse) => void }) {
  const [query, setQuery] = useState('');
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

/** Same client-side-filter-over-the-loaded-page judgment call as `CoursePickerSheet` — `BatchController::index()` has no `?q=` search either. */
function BatchPickerField({
  control,
  error,
  selectedTitle,
  onSelected,
}: {
  control: Control<FormValues>;
  error?: string;
  selectedTitle: string | null;
  onSelected: (title: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <AppText variant="label" className="mb-2 text-text-secondary">
        Batch
      </AppText>
      <Controller
        control={control}
        name="batchId"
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
                  Select a batch
                </AppText>
              )}
              <AppText variant="label" className="text-accent-600 dark:text-accent-500">
                {field.value ? 'Change' : 'Select'}
              </AppText>
            </Pressable>
            <BatchPickerSheet
              visible={open}
              onClose={() => setOpen(false)}
              onSelect={(batch) => {
                field.onChange(batch.id);
                onSelected(`${batch.title} · ${batch.courseTitle}`);
                setOpen(false);
              }}
            />
          </>
        )}
      />
      {error ? (
        <AppText variant="caption" className="mt-1 text-danger-700 dark:text-danger-500">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

function BatchPickerSheet({ visible, onClose, onSelect }: { visible: boolean; onClose: () => void; onSelect: (batch: AdminBatch) => void }) {
  const [query, setQuery] = useState('');
  const batches = useAdminBatchesQuery('', '');
  const rows = useMemo(() => {
    const all = batches.data?.pages.flatMap((page) => page.items) ?? [];
    const q = query.trim().toLowerCase();
    return q ? all.filter((batch) => batch.title.toLowerCase().includes(q) || batch.courseTitle.toLowerCase().includes(q)) : all;
  }, [batches.data, query]);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <AppText variant="heading-sm" className="mb-3">
        Select a batch
      </AppText>
      <InputField placeholder="Filter by title" value={query} onChangeText={setQuery} autoCorrect={false} containerClassName="mb-3" />
      <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
        {batches.isPending ? (
          <ActivityIndicator color={COLORS.accent[600]} style={{ marginVertical: 16 }} />
        ) : batches.isError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {batches.error.message}
          </AppText>
        ) : rows.length === 0 ? (
          <AppText variant="body" className="text-text-secondary">
            No batches found.
          </AppText>
        ) : (
          <View style={{ gap: 8, paddingBottom: 8 }}>
            {rows.map((batch) => (
              <Pressable
                key={batch.id}
                onPress={() => onSelect(batch)}
                className="rounded-sm border border-border px-3 py-3 active:bg-surface-sunken"
              >
                <AppText variant="body-emphasis" numberOfLines={1}>
                  {batch.title}
                </AppText>
                <AppText variant="caption" numberOfLines={1} className="mt-0.5">
                  {batch.courseTitle}
                </AppText>
              </Pressable>
            ))}
            {batches.hasNextPage ? (
              <Button
                label={batches.isFetchingNextPage ? 'Loading…' : 'Load more'}
                variant="secondary"
                onPress={() => void batches.fetchNextPage()}
                loading={batches.isFetchingNextPage}
              />
            ) : null}
          </View>
        )}
      </ScrollView>
    </BottomSheet>
  );
}
