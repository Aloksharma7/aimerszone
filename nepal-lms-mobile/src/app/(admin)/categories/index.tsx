import { zodResolver } from '@hookform/resolvers/zod';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip, StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { InputField } from '@/components/ui/input';
import { ListRowSkeleton } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import {
  useAdminCategoriesQuery,
  useCreateAdminCategoryMutation,
  useDeleteAdminCategoryMutation,
  useUpdateAdminCategoryMutation,
} from '@/hooks/use-admin-categories';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { AdminCategory } from '@/types/lms';

const schema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(120, 'Keep this under 120 characters'),
  slug: z
    .union([z.literal(''), z.string().trim().max(140, 'Keep this under 140 characters').regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase letters, numbers, and hyphens only')])
    .optional(),
  description: z.string().trim().max(500, 'Keep this under 500 characters').optional(),
  sortOrder: z.string().trim().regex(/^\d*$/, 'Numbers only'),
  isActive: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  name: 'name',
  slug: 'slug',
  description: 'description',
  sort_order: 'sortOrder',
  is_active: 'isActive',
};

const EMPTY_FORM: FormValues = { name: '', slug: '', description: '', sortOrder: '0', isActive: true };

/**
 * Categories — a single flat screen, list plus an inline add/edit form,
 * matching the old web app's Categories page shape (no separate new/edit
 * routes). `GET /admin/categories` (`Admin\CategoryController::index()`)
 * is unpaginated (a flat list, includes inactive categories the public
 * catalogue hides) but still rendered through `FlashList` per this build's
 * "FlashList for growable lists" convention.
 */
export default function AdminCategoriesScreen() {
  const router = useRouter();
  const categories = useAdminCategoriesQuery();
  const createCategory = useCreateAdminCategoryMutation();
  const [editingId, setEditingId] = useState<string | null>(null);
  const updateCategory = useUpdateAdminCategoryMutation(editingId ?? '');
  const deleteCategory = useDeleteAdminCategoryMutation();
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY_FORM });

  useEffect(() => {
    if (!editingId) return;
    const current = categories.data?.find((category) => category.id === editingId);
    if (current) {
      reset({
        name: current.name,
        slug: current.slug,
        description: current.description ?? '',
        sortOrder: String(current.sortOrder),
        isActive: current.isActive,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  function startEdit(category: AdminCategory) {
    setFormError(null);
    setEditingId(category.id);
  }

  function cancelEdit() {
    setFormError(null);
    setEditingId(null);
    reset(EMPTY_FORM);
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const payload = {
      name: values.name,
      slug: values.slug || undefined,
      description: values.description || undefined,
      sortOrder: values.sortOrder ? Number(values.sortOrder) : undefined,
      isActive: values.isActive,
    };
    try {
      if (editingId) {
        await updateCategory.mutateAsync(payload);
        showToast('Category updated.', 'success');
      } else {
        await createCategory.mutateAsync(payload);
        showToast('Category created.', 'success');
      }
      cancelEdit();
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
    }
  });

  async function handleDelete(category: AdminCategory) {
    setDeletingId(category.id);
    try {
      const result = await deleteCategory.mutateAsync(category.id);
      showToast(result.message, 'success');
      if (editingId === category.id) cancelEdit();
    } catch (error) {
      // `category_in_use` (409) — surfaced verbatim; the delete button is
      // already disabled ahead of time when `courseCount > 0`, so reaching
      // this branch means a course was added in the moment between load
      // and tap.
      showToast((error as NormalizedApiError).message, 'danger');
    } finally {
      setDeletingId(null);
    }
  }

  const saving = createCategory.isPending || updateCategory.isPending;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Categories" onBack={() => router.back()} />

      {categories.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : categories.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {categories.error.message}
          </AppText>
          <Button label="Try again" onPress={() => categories.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<AdminCategory>
          data={categories.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={
            <Card variant="hero" className="mb-4">
              <AppText variant="heading-sm" className="mb-4">
                {editingId ? 'Edit category' : 'New category'}
              </AppText>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <InputField label="Name" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.name?.message} maxLength={120} />
                )}
              />
              <Controller
                control={control}
                name="slug"
                render={({ field }) => (
                  <InputField
                    containerClassName="mt-4"
                    label="Slug (optional)"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.slug?.message}
                    autoCapitalize="none"
                    placeholder="auto-generated if left blank"
                    maxLength={140}
                  />
                )}
              />
              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <InputField
                    containerClassName="mt-4"
                    label="Description (optional)"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.description?.message}
                    multiline
                    maxLength={500}
                  />
                )}
              />
              <Controller
                control={control}
                name="sortOrder"
                render={({ field }) => (
                  <InputField
                    containerClassName="mt-4"
                    label="Sort order"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.sortOrder?.message}
                    keyboardType="number-pad"
                    maxLength={3}
                  />
                )}
              />
              <View className="mt-4">
                <AppText variant="label" className="mb-2 text-text-secondary">
                  Visibility
                </AppText>
                <Controller
                  control={control}
                  name="isActive"
                  render={({ field }) => (
                    <View className="flex-row" style={{ gap: 8 }}>
                      <SelectableChip label="Active" selected={field.value} onPress={() => field.onChange(true)} />
                      <SelectableChip label="Inactive" selected={!field.value} onPress={() => field.onChange(false)} />
                    </View>
                  )}
                />
              </View>
              {formError ? (
                <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
                  {formError}
                </AppText>
              ) : null}
              <Button label={editingId ? 'Save changes' : 'Create category'} className="mt-5" onPress={onSubmit} loading={saving} />
              {editingId ? <Button label="Cancel edit" variant="secondary" className="mt-3" onPress={cancelEdit} disabled={saving} /> : null}
            </Card>
          }
          ListEmptyComponent={<EmptyState icon="folder" title="No categories yet" description="Create your first category above — the course form needs at least one." />}
          renderItem={({ item }) => (
            <Card variant="standard">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-3">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {item.name}
                  </AppText>
                  <AppText variant="caption" className="mt-0.5" numberOfLines={1}>
                    {item.slug}
                  </AppText>
                </View>
                <StatusPill label={item.isActive ? 'Active' : 'Inactive'} tone={item.isActive ? 'success' : 'info'} />
              </View>
              {item.description ? (
                <AppText variant="body" className="mt-2 text-text-secondary" numberOfLines={2}>
                  {item.description}
                </AppText>
              ) : null}
              <View className="mt-3 flex-row items-center justify-between">
                <AppText variant="caption">
                  {item.courseCount} course{item.courseCount === 1 ? '' : 's'} · sort {item.sortOrder}
                </AppText>
              </View>
              <View className="mt-3 flex-row" style={{ gap: 8 }}>
                <Button label="Edit" variant="secondary" fullWidth={false} className="flex-1" onPress={() => startEdit(item)} />
                <Button
                  label={item.courseCount > 0 ? 'In use' : 'Delete'}
                  variant="destructive-outline"
                  fullWidth={false}
                  className="flex-1"
                  disabled={item.courseCount > 0}
                  loading={deletingId === item.id}
                  onPress={() => handleDelete(item)}
                />
              </View>
              {item.courseCount > 0 ? (
                <AppText variant="caption" className="mt-2 text-text-secondary">
                  This category still has courses. Move them first, or deactivate the category instead.
                </AppText>
              ) : null}
            </Card>
          )}
        />
      )}
    </View>
  );
}
