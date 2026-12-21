import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Switch, View } from 'react-native';
import { z } from 'zod';

import { SelectableChip } from '@/components/ui/badge';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import type { UpsertAdminCoursePayload } from '@/lib/data/admin';
import type { AdminCategory, AdminCourse, AdminCourseFeature } from '@/types/lms';

/**
 * `CourseController::forceDestroy()` (`DELETE /admin/courses/{course}/
 * permanent`) is deliberately not wired up anywhere in this build — see
 * `src/lib/data/admin.ts`'s comment next to the routes it skips. It's only
 * ever reachable once a course has zero enrolments and zero batches, ever
 * (not just active ones), which makes it rare enough — and dangerous
 * enough, no undo — that it isn't worth a button in a mobile admin app.
 * Archive (`destroy()`/`restore()`, both wired up on the course detail
 * screen) covers every real day-to-day need; a genuinely-never-touched
 * course can be force-deleted from the web admin if that ever comes up.
 */
export const ADMIN_COURSE_FORCE_DELETE_SCOPE_NOTE =
  'forceDestroy() intentionally left unbuilt on mobile — archive covers the real need, and the permanent-delete path is rare and irreversible enough not to deserve screen space here.';

const FEATURE_OPTIONS: AdminCourseFeature[] = ['Live', 'Recordings', 'Tests', 'Notes'];

/** Mirrors the backend's own slug derivation closely enough for a live preview — the server is still the source of truth (and rejects a bad one with `422`). */
function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
}

const priceStringSchema = z.string().trim().regex(/^\d*$/, 'Whole rupees only');

export const adminCourseFormSchema = z
  .object({
    title: z.string().trim().min(2, 'At least 2 characters').max(180, 'Keep this under 180 characters'),
    slug: z
      .string()
      .trim()
      .min(2, 'At least 2 characters')
      .max(160, 'Keep this under 160 characters')
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase letters, numbers, and hyphens only'),
    code: z.string().trim().max(32, 'Keep this under 32 characters').optional(),
    categoryId: z.string().optional(),
    shortTitle: z.string().trim().max(120, 'Keep this under 120 characters').optional(),
    shortDescription: z.string().trim().max(500, 'Keep this under 500 characters').optional(),
    description: z.string().trim().max(20000, 'Keep this under 20,000 characters').optional(),
    accessType: z.enum(['free', 'paid']),
    priceNpr: priceStringSchema,
    originalPriceNpr: priceStringSchema,
    features: z.array(z.enum(['Live', 'Recordings', 'Tests', 'Notes'])).max(8, 'Up to 8 features'),
    published: z.boolean(),
  })
  .refine((data) => data.accessType === 'free' || data.priceNpr.trim() !== '', {
    message: 'Enter a price for a paid course',
    path: ['priceNpr'],
  });

export type AdminCourseFormValues = z.infer<typeof adminCourseFormSchema>;

/** Maps the backend's snake_case validation field names back onto this form's fields — shared by the New and Edit screens' `catch` blocks. */
export const ADMIN_COURSE_SERVER_FIELD_MAP: Record<string, keyof AdminCourseFormValues> = {
  title: 'title',
  slug: 'slug',
  code: 'code',
  category_id: 'categoryId',
  short_title: 'shortTitle',
  short_description: 'shortDescription',
  description: 'description',
  access_type: 'accessType',
  price_npr: 'priceNpr',
  original_price_npr: 'originalPriceNpr',
  features: 'features',
};

function defaultValuesFor(course?: AdminCourse): AdminCourseFormValues {
  if (!course) {
    return {
      title: '',
      slug: '',
      code: '',
      categoryId: '',
      shortTitle: '',
      shortDescription: '',
      description: '',
      accessType: 'free',
      priceNpr: '',
      originalPriceNpr: '',
      features: [],
      published: false,
    };
  }
  return {
    title: course.title,
    slug: course.slug,
    code: course.code ?? '',
    categoryId: course.category?.id ?? '',
    shortTitle: course.shortTitle ?? '',
    shortDescription: course.shortDescription ?? '',
    description: course.description ?? '',
    accessType: course.accessType,
    // See `ApiAdminCourse`'s comment: `startingPriceNpr` is the real
    // `price_npr` only when no batch has its own price, which is the norm
    // for anything this screen touches. The Edit screen only re-sends
    // `priceNpr` when the administrator actually dirties this field (see
    // `adminCourseFormValuesToPayload`'s caller in `[courseId].tsx`), so
    // prefilling with the derived value can never silently overwrite a
    // real per-batch price with a stale one.
    priceNpr: course.accessType === 'paid' ? String(course.startingPriceNpr) : '',
    originalPriceNpr: course.originalPriceNpr != null ? String(course.originalPriceNpr) : '',
    features: course.features,
    published: course.published,
  };
}

/**
 * Shared create/edit form state for Admin's Courses screens. Wraps
 * `useForm` with `adminCourseFormSchema` and owns the title -> slug
 * auto-derivation: a brand new course's slug tracks the title until the
 * administrator edits the slug field directly (a UI-level lock, matching
 * the old web app's own behavior), while an existing course's slug starts
 * locked outright — editing an existing course's title should never
 * silently rewrite a URL that may already be shared/bookmarked.
 *
 * Only call this once the relevant `course` (for the edit screen) has
 * actually loaded — mount the form itself behind the query's pending/error
 * branches, the same way `(admin)/users/[userId].tsx`'s `EditDetailsSheet`
 * is only rendered once `detail.data` exists, rather than trying to
 * re-sync `defaultValues` after an async fetch resolves.
 */
export function useAdminCourseForm(course?: AdminCourse) {
  const [slugLocked, setSlugLocked] = useState(Boolean(course));
  const form = useForm<AdminCourseFormValues>({
    resolver: zodResolver(adminCourseFormSchema),
    defaultValues: defaultValuesFor(course),
  });

  const title = form.watch('title');
  useEffect(() => {
    if (slugLocked) return;
    form.setValue('slug', slugify(title), { shouldValidate: false });
    // Only title/slugLocked should re-run this — `form` is stable from
    // useForm and including it would just be noise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, slugLocked]);

  return { ...form, slugLocked, unlockSlug: () => setSlugLocked(true) };
}

export type AdminCourseForm = ReturnType<typeof useAdminCourseForm>;

export type AdminCourseFormFieldsProps = {
  form: AdminCourseForm;
  categories: AdminCategory[];
  /**
   * `new.tsx` drives publish state with its own explicit "Save as draft" /
   * "Save and publish" buttons instead — showing this switch there too
   * would just be a second, redundant control for the same decision. The
   * edit screen wants both: this switch for a quick, no-reason-required
   * live toggle, alongside its own bigger "Archive" action for the
   * lifecycle change that actually needs a confirmation step. Defaults to
   * shown, since the edit screen is the more common caller.
   */
  showPublishedSwitch?: boolean;
};

/**
 * The fields themselves — rendered inline (inside the caller's own
 * `ScrollView`) by both `(admin)/courses/new.tsx` and
 * `(admin)/courses/[courseId].tsx`, each of which owns its own submit
 * button(s), top-level form error banner, and (for `new.tsx`) the
 * post-create thumbnail step around this.
 */
export function AdminCourseFormFields({ form, categories, showPublishedSwitch = true }: AdminCourseFormFieldsProps) {
  const {
    control,
    formState: { errors },
    watch,
  } = form;
  const accessType = watch('accessType');

  return (
    <View style={{ gap: 20 }}>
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
            placeholder="e.g. IELTS Foundation Batch"
          />
        )}
      />

      <Controller
        control={control}
        name="slug"
        render={({ field }) => (
          <InputField
            label="Slug"
            value={field.value}
            onChangeText={(text) => {
              form.unlockSlug();
              field.onChange(text);
            }}
            onBlur={field.onBlur}
            error={errors.slug?.message}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={160}
            placeholder="auto-generated-from-title"
          />
        )}
      />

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
            maxLength={32}
            placeholder="Auto-generated if left blank"
          />
        )}
      />

      <View>
        <AppText variant="label" className="mb-2 text-text-secondary">
          Category
        </AppText>
        <Controller
          control={control}
          name="categoryId"
          render={({ field }) => (
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {categories.map((category) => (
                <SelectableChip
                  key={category.id}
                  label={category.name}
                  selected={field.value === category.id}
                  onPress={() => field.onChange(field.value === category.id ? '' : category.id)}
                />
              ))}
            </View>
          )}
        />
        {categories.length === 0 ? (
          <AppText variant="caption" className="mt-2 text-text-secondary">
            No categories yet — create one from Categories first.
          </AppText>
        ) : null}
      </View>

      <Controller
        control={control}
        name="shortTitle"
        render={({ field }) => (
          <InputField
            label="Short title (optional)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.shortTitle?.message}
            maxLength={120}
            placeholder="Shown on cards and lists"
          />
        )}
      />

      <Controller
        control={control}
        name="shortDescription"
        render={({ field }) => (
          <InputField
            label="Short description (optional)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.shortDescription?.message}
            multiline
            maxLength={500}
          />
        )}
      />

      <Controller
        control={control}
        name="description"
        render={({ field }) => (
          <InputField
            label="Full description (optional)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.description?.message}
            multiline
            maxLength={20000}
          />
        )}
      />

      <View>
        <AppText variant="label" className="mb-2 text-text-secondary">
          Access
        </AppText>
        <Controller
          control={control}
          name="accessType"
          render={({ field }) => (
            <View className="flex-row" style={{ gap: 8 }}>
              <SelectableChip label="Free" selected={field.value === 'free'} onPress={() => field.onChange('free')} />
              <SelectableChip label="Paid" selected={field.value === 'paid'} onPress={() => field.onChange('paid')} />
            </View>
          )}
        />
      </View>

      {accessType === 'paid' ? (
        <>
          <Controller
            control={control}
            name="priceNpr"
            render={({ field }) => (
              <InputField
                label="Price (NPR)"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.priceNpr?.message}
                keyboardType="number-pad"
                maxLength={8}
              />
            )}
          />
          <Controller
            control={control}
            name="originalPriceNpr"
            render={({ field }) => (
              <InputField
                label="Original price (optional, for a strike-through)"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={errors.originalPriceNpr?.message}
                keyboardType="number-pad"
                maxLength={8}
              />
            )}
          />
        </>
      ) : null}

      <View>
        <AppText variant="label" className="mb-2 text-text-secondary">
          Features
        </AppText>
        <Controller
          control={control}
          name="features"
          render={({ field }) => (
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {FEATURE_OPTIONS.map((feature) => {
                const selected = field.value.includes(feature);
                return (
                  <SelectableChip
                    key={feature}
                    label={feature}
                    selected={selected}
                    onPress={() => field.onChange(selected ? field.value.filter((item) => item !== feature) : [...field.value, feature])}
                  />
                );
              })}
            </View>
          )}
        />
      </View>

      {showPublishedSwitch ? (
        <Controller
          control={control}
          name="published"
          render={({ field }) => (
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <AppText variant="body-emphasis">Published</AppText>
                <AppText variant="caption" className="mt-0.5 text-text-secondary">
                  Visible in the public catalogue once on. Off keeps it a draft, visible only here.
                </AppText>
              </View>
              <Switch value={field.value} onValueChange={field.onChange} trackColor={{ true: COLORS.accent[600], false: COLORS.light.borderStrong }} />
            </View>
          )}
        />
      ) : null}
    </View>
  );
}

/** Converts the form's all-string values into the shaped payload `useCreateAdminCourseMutation`/`useUpdateAdminCourseMutation` expect — every field included, for a full create. */
export function adminCourseFormValuesToPayload(values: AdminCourseFormValues): UpsertAdminCoursePayload {
  return {
    title: values.title.trim(),
    slug: values.slug.trim(),
    code: values.code?.trim() || undefined,
    categoryId: values.categoryId || undefined,
    shortTitle: values.shortTitle?.trim() || undefined,
    shortDescription: values.shortDescription?.trim() || undefined,
    description: values.description?.trim() || undefined,
    accessType: values.accessType,
    priceNpr: values.accessType === 'paid' && values.priceNpr.trim() !== '' ? Number(values.priceNpr) : undefined,
    originalPriceNpr: values.originalPriceNpr.trim() !== '' ? Number(values.originalPriceNpr) : undefined,
    features: values.features,
    published: values.published,
  };
}

/**
 * The Edit screen's "Save changes" — like `(admin)/users/[userId].tsx`'s
 * `EditDetailsSheet`, only fields the administrator actually touched are
 * sent, both to avoid re-validating/re-writing unrelated columns on every
 * save and, specifically for `priceNpr`, to never write the possibly-stale
 * `startingPriceNpr` this form was prefilled with back over a real
 * per-batch price (see `defaultValuesFor`'s comment). `published` is
 * intentionally excluded — the Edit screen drives that through its own
 * live switch and `useUpdateAdminCourseMutation` call, not this form.
 */
export function adminCourseFormDirtyPayload(
  values: AdminCourseFormValues,
  dirtyFields: Partial<Record<keyof AdminCourseFormValues, unknown>>,
): UpsertAdminCoursePayload {
  const full = adminCourseFormValuesToPayload(values);
  const partial: UpsertAdminCoursePayload = {};
  if (dirtyFields.title) partial.title = full.title;
  if (dirtyFields.slug) partial.slug = full.slug;
  if (dirtyFields.code) partial.code = full.code ?? null;
  if (dirtyFields.categoryId) partial.categoryId = full.categoryId ?? null;
  if (dirtyFields.shortTitle) partial.shortTitle = full.shortTitle ?? null;
  if (dirtyFields.shortDescription) partial.shortDescription = full.shortDescription ?? null;
  if (dirtyFields.description) partial.description = full.description ?? null;
  if (dirtyFields.accessType) partial.accessType = full.accessType;
  if (dirtyFields.priceNpr) partial.priceNpr = full.priceNpr;
  if (dirtyFields.originalPriceNpr) partial.originalPriceNpr = full.originalPriceNpr ?? null;
  if (dirtyFields.features) partial.features = full.features;
  return partial;
}
