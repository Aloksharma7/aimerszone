import { zodResolver } from '@hookform/resolvers/zod';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, View } from 'react-native';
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
  useAdminFaqsQuery,
  useCreateAdminFaqMutation,
  useDeleteAdminFaqMutation,
  useUpdateAdminFaqMutation,
} from '@/hooks/use-admin-faqs';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { AdminFaq } from '@/types/lms';

const schema = z.object({
  question: z.string().trim().min(5, 'At least 5 characters').max(255, 'Keep this under 255 characters'),
  answer: z.string().trim().min(5, 'At least 5 characters').max(5000, 'Keep this under 5,000 characters'),
  category: z.string().trim().max(40, 'Keep this under 40 characters').optional(),
  sortOrder: z.string().trim().regex(/^\d*$/, 'Numbers only'),
  isPublished: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  question: 'question',
  answer: 'answer',
  category: 'category',
  sort_order: 'sortOrder',
  is_published: 'isPublished',
};

const EMPTY_FORM: FormValues = { question: '', answer: '', category: '', sortOrder: '0', isPublished: true };

/**
 * FAQs — a single flat screen, list plus an inline add/edit form, same
 * shape as Categories. `GET /admin/faqs` (`Admin\FaqController::index()`)
 * is unpaginated (a flat array, includes unpublished entries the public
 * support page hides) but still rendered through `FlashList` per this
 * build's "FlashList for growable lists" convention.
 *
 * Unlike Categories' `category_in_use` 409, `FaqController::destroy()` has
 * no in-use guard at all — deletion here is a plain confirm-then-delete,
 * never a conditionally-disabled button.
 */
export default function AdminFaqsScreen() {
  const router = useRouter();
  const faqs = useAdminFaqsQuery();
  const createFaq = useCreateAdminFaqMutation();
  const [editingId, setEditingId] = useState<string | null>(null);
  const updateFaq = useUpdateAdminFaqMutation(editingId ?? '');
  const deleteFaq = useDeleteAdminFaqMutation();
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
    const current = faqs.data?.find((faq) => faq.id === editingId);
    if (current) {
      reset({
        question: current.question,
        answer: current.answer,
        category: current.category,
        sortOrder: String(current.sortOrder),
        isPublished: current.isPublished,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  function startEdit(faq: AdminFaq) {
    setFormError(null);
    setEditingId(faq.id);
  }

  function cancelEdit() {
    setFormError(null);
    setEditingId(null);
    reset(EMPTY_FORM);
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const payload = {
      question: values.question,
      answer: values.answer,
      category: values.category || undefined,
      sortOrder: values.sortOrder ? Number(values.sortOrder) : undefined,
      isPublished: values.isPublished,
    };
    try {
      if (editingId) {
        await updateFaq.mutateAsync(payload);
        showToast('FAQ updated.', 'success');
      } else {
        await createFaq.mutateAsync(payload);
        showToast('FAQ created.', 'success');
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

  function handleDelete(faq: AdminFaq) {
    Alert.alert('Delete this FAQ?', faq.question, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingId(faq.id);
          try {
            const result = await deleteFaq.mutateAsync(faq.id);
            showToast(result.message, 'success');
            if (editingId === faq.id) cancelEdit();
          } catch (error) {
            showToast((error as NormalizedApiError).message, 'danger');
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  }

  const saving = createFaq.isPending || updateFaq.isPending;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="FAQs" onBack={() => router.back()} />

      {faqs.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-4">
          <ListRowSkeleton />
          <ListRowSkeleton />
          <ListRowSkeleton />
        </View>
      ) : faqs.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {faqs.error.message}
          </AppText>
          <Button label="Try again" onPress={() => faqs.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <FlashList<AdminFaq>
          data={faqs.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={
            <Card variant="hero" className="mb-4">
              <AppText variant="heading-sm" className="mb-4">
                {editingId ? 'Edit FAQ' : 'New FAQ'}
              </AppText>
              <Controller
                control={control}
                name="question"
                render={({ field }) => (
                  <InputField
                    label="Question"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.question?.message}
                    multiline
                    maxLength={255}
                  />
                )}
              />
              <Controller
                control={control}
                name="answer"
                render={({ field }) => (
                  <InputField
                    containerClassName="mt-4"
                    label="Answer"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.answer?.message}
                    multiline
                    maxLength={5000}
                  />
                )}
              />
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <InputField
                    containerClassName="mt-4"
                    label="Category (optional)"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.category?.message}
                    autoCapitalize="none"
                    placeholder="general"
                    maxLength={40}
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
                  name="isPublished"
                  render={({ field }) => (
                    <View className="flex-row" style={{ gap: 8 }}>
                      <SelectableChip label="Published" selected={field.value} onPress={() => field.onChange(true)} />
                      <SelectableChip label="Unpublished" selected={!field.value} onPress={() => field.onChange(false)} />
                    </View>
                  )}
                />
              </View>
              {formError ? (
                <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
                  {formError}
                </AppText>
              ) : null}
              <Button label={editingId ? 'Save changes' : 'Create FAQ'} className="mt-5" onPress={onSubmit} loading={saving} />
              {editingId ? <Button label="Cancel edit" variant="secondary" className="mt-3" onPress={cancelEdit} disabled={saving} /> : null}
            </Card>
          }
          ListEmptyComponent={<EmptyState icon="help-circle" title="No FAQs yet" description="Create your first question above — it will show on the public support page once published." />}
          renderItem={({ item }) => (
            <Card variant="standard">
              <View className="flex-row items-start justify-between">
                <AppText variant="body-emphasis" className="flex-1 pr-3" numberOfLines={2}>
                  {item.question}
                </AppText>
                <StatusPill label={item.isPublished ? 'Published' : 'Unpublished'} tone={item.isPublished ? 'success' : 'info'} />
              </View>
              <AppText variant="body" className="mt-2 text-text-secondary" numberOfLines={2}>
                {item.answer}
              </AppText>
              <AppText variant="caption" className="mt-2">
                {item.category} · sort {item.sortOrder}
              </AppText>
              <View className="mt-3 flex-row" style={{ gap: 8 }}>
                <Button label="Edit" variant="secondary" fullWidth={false} className="flex-1" onPress={() => startEdit(item)} />
                <Button
                  label="Delete"
                  variant="destructive-outline"
                  fullWidth={false}
                  className="flex-1"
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
