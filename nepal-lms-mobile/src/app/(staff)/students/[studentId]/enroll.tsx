import { zodResolver } from '@hookform/resolvers/zod';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { COLORS } from '@/constants/theme';
import { useStaffCourseQuery, useStaffCoursesQuery, useStaffPaymentMethodsQuery } from '@/hooks/use-staff-courses';
import { useStaffStudentQuery } from '@/hooks/use-staff-students';
import { useCreateStaffPaymentSubmissionMutation } from '@/hooks/use-staff-payments';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { DATE_INPUT_REGEX, isValidCalendarDate } from '@/lib/data/datetime-input';
import { formatNpr } from '@/lib/data/format';
import type { StaffCourseListItem, StaffPickerBatch } from '@/types/lms';

function todayDateInput(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const schema = z.object({
  courseId: z.string().min(1, 'Select a course'),
  paymentMethod: z.string().min(1, 'Select a payment method'),
  amountNpr: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Whole rupees only')
    .refine((value) => Number(value) >= 0 && Number(value) <= 10000000, 'Enter an amount between 0 and 10,000,000'),
  payerName: z.string().trim().min(2, 'At least 2 characters').max(120, 'Keep this under 120 characters'),
  transactionReference: z.string().trim().max(120, 'Keep this under 120 characters').optional(),
  paymentDate: z
    .string()
    .regex(DATE_INPUT_REGEX, 'Use YYYY-MM-DD')
    .refine(isValidCalendarDate, 'Enter a real date')
    .refine((value) => value <= todayDateInput(), 'Payment date cannot be in the future'),
  internalNote: z.string().trim().max(500, 'Keep this under 500 characters').optional(),
});

type FormValues = z.infer<typeof schema>;

const SERVER_FIELD_MAP: Record<string, keyof FormValues> = {
  student_id: 'courseId',
  course_id: 'courseId',
  payment_method: 'paymentMethod',
  amount_npr: 'amountNpr',
  payer_name: 'payerName',
  transaction_reference: 'transactionReference',
  payment_date: 'paymentDate',
  internal_note: 'internalNote',
};

/** Course picker sheet — `GET /staff/courses`, searchable, paginated via `useInfiniteQuery` (same shape as the Catalogue screen's own course search). */
function CoursePickerSheet({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (course: StaffCourseListItem) => void;
}) {
  const [query, setQuery] = useState('');
  const courses = useStaffCoursesQuery(query.trim());
  const rows = useMemo(() => courses.data?.pages.flatMap((page) => page.items) ?? [], [courses.data]);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <AppText variant="heading-sm" className="mb-3">
        Select a course
      </AppText>
      <InputField placeholder="Search courses" value={query} onChangeText={setQuery} autoCorrect={false} containerClassName="mb-3" />
      <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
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
                onPress={() => {
                  onSelect(course);
                  onClose();
                }}
                className="flex-row items-center justify-between rounded-sm border border-border px-3 py-3 active:bg-surface-sunken"
              >
                <View className="flex-1 pr-2">
                  <AppText variant="body-emphasis" numberOfLines={1}>
                    {course.title}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1}>
                    {course.batchesCount} batch{course.batchesCount === 1 ? '' : 'es'}
                  </AppText>
                </View>
                {course.accessType === 'paid' ? (
                  <AppText variant="body-emphasis" numeric>
                    {formatNpr(course.startingPriceNpr)}
                  </AppText>
                ) : (
                  <AppText variant="body-emphasis">Free</AppText>
                )}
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

type ProofAsset = { uri: string; fileName: string; mimeType: string };

/**
 * Enroll flow — `POST /staff/payment-submissions`
 * (`Staff\PaymentSubmissionController::store()`). Course -> batch (from the
 * course's own `show()` payload — there is no separate `staff` batch-list
 * endpoint) -> payment method -> amount (auto-filled from the batch price,
 * stays editable — a discount or waiver is a real, valid amount) -> payer
 * name -> optional transaction reference -> payment date -> proof capture
 * -> draft-or-submit.
 */
export default function StaffEnrollScreen() {
  const router = useRouter();
  const { studentId } = useLocalSearchParams<{ studentId: string }>();
  const student = useStaffStudentQuery(studentId);
  const paymentMethods = useStaffPaymentMethodsQuery();
  const createSubmission = useCreateStaffPaymentSubmissionMutation();

  const [coursePickerOpen, setCoursePickerOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<StaffCourseListItem | null>(null);
  const courseDetail = useStaffCourseQuery(selectedCourse?.id);
  // Batch selection is chip-driven (no free-text entry), and kept as plain
  // state rather than an RHF field — `watch()` disables React Compiler
  // memoization for this component, and a batch's own id isn't itself
  // validated by the schema (the backend defaults to the earliest
  // enrollable batch when it's omitted), so there's nothing `react-hook-form`
  // needs to own here.
  const [batchId, setBatchId] = useState('');
  const [proof, setProof] = useState<ProofAsset | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      courseId: '',
      paymentMethod: '',
      amountNpr: '0',
      payerName: '',
      transactionReference: '',
      paymentDate: todayDateInput(),
      internalNote: '',
    },
  });

  const enrollableBatches: StaffPickerBatch[] = useMemo(
    () => (courseDetail.data?.batches ?? []).filter((batch) => batch.status === 'open' || batch.status === 'ongoing'),
    [courseDetail.data],
  );

  // Auto-select the course's only (or first enrollable) batch and pre-fill
  // the amount from its price — still fully editable, since a waiver or
  // partial payment is a genuine value, not a mistake to correct.
  useEffect(() => {
    if (!courseDetail.data) return;
    const batches = courseDetail.data.batches.filter((batch) => batch.status === 'open' || batch.status === 'ongoing');
    const first = batches[0];
    if (first) {
      setBatchId(first.id);
      setValue('amountNpr', String(first.priceNpr));
    } else {
      setBatchId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseDetail.data]);

  function handleSelectCourse(course: StaffCourseListItem) {
    setSelectedCourse(course);
    setValue('courseId', course.id);
    setBatchId('');
  }

  function handleSelectBatch(batch: StaffPickerBatch) {
    setBatchId(batch.id);
    setValue('amountNpr', String(batch.priceNpr));
  }

  async function pickProof(source: 'camera' | 'library') {
    const permission =
      source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast(source === 'camera' ? 'Camera access is needed to capture proof.' : 'Photo library access is needed to select proof.', 'danger');
      return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || result.assets.length === 0) return;
    const asset = result.assets[0];
    try {
      // Same `content://` -> `file://` normalization fix already applied in
      // `(student)/profile/edit.tsx`'s `handlePickAvatar` — on Android the
      // picker can hand back a `content://` URI that React Native's
      // multipart upload can't reliably read, surfacing as a generic
      // network error. Copying into the app's own cache directory first
      // guarantees a `file://` path FormData can always read.
      const sourceFile = new File(asset.uri);
      const localFile = new File(Paths.cache, `payment-proof-${Date.now()}${sourceFile.extension || '.jpg'}`);
      await sourceFile.copy(localFile);
      setProof({ uri: localFile.uri, fileName: asset.fileName ?? localFile.name, mimeType: asset.mimeType ?? 'image/jpeg' });
      setProofError(null);
    } catch {
      showToast('Unable to use that photo. Try again.', 'danger');
    }
  }

  const onSubmit = (status: 'draft' | 'submitted') =>
    handleSubmit(async (values) => {
      setFormError(null);
      if (status === 'submitted' && !proof) {
        setProofError('Proof is required to submit for review (a draft can be saved without it).');
        return;
      }
      setProofError(null);
      try {
        const created = await createSubmission.mutateAsync({
          studentId: studentId as string,
          courseId: values.courseId,
          batchId: batchId || undefined,
          paymentMethod: values.paymentMethod,
          amountNpr: Number(values.amountNpr),
          payerName: values.payerName,
          transactionReference: values.transactionReference || undefined,
          paymentDate: values.paymentDate,
          internalNote: values.internalNote || undefined,
          status,
          proof: proof ?? undefined,
        });
        showToast(status === 'draft' ? 'Saved as a draft.' : `Submitted — status: ${created.status}.`, 'success');
        router.replace(`/(staff)/students/${studentId}` as never);
      } catch (error) {
        const apiError = error as NormalizedApiError;
        if (apiError.code === 'validation_failed' && apiError.validation) {
          // `batch_id` has no form field of its own (batch selection is
          // chip-driven, not an RHF field — see the state comment above),
          // so any validation error on it surfaces as a plain form error
          // instead of being silently dropped.
          let unmapped: string | null = null;
          for (const [serverField, messages] of Object.entries(apiError.validation)) {
            const formField = SERVER_FIELD_MAP[serverField];
            if (formField && messages[0]) setError(formField, { message: messages[0] });
            else if (messages[0]) unmapped = messages[0];
          }
          if (unmapped) setFormError(unmapped);
          return;
        }
        setFormError(apiError.message);
      }
    });

  if (!studentId) return null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title="Enroll student" onBack={() => router.back()} />
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {student.data ? (
          <Card variant="standard">
            <AppText variant="overline">Student</AppText>
            <AppText variant="body-emphasis" className="mt-1">
              {student.data.name}
            </AppText>
          </Card>
        ) : null}

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Course
          </AppText>
          <Pressable
            onPress={() => setCoursePickerOpen(true)}
            className="flex-row items-center justify-between rounded-xs border-[1.5px] border-border-strong bg-surface-sunken px-4 py-3"
          >
            <AppText variant="body" numberOfLines={1} className={selectedCourse ? '' : 'text-text-muted'}>
              {selectedCourse?.title ?? 'Select a course'}
            </AppText>
            <AppText variant="label" className="text-accent-600 dark:text-accent-500">
              {selectedCourse ? 'Change' : 'Select'}
            </AppText>
          </Pressable>
          {errors.courseId ? (
            <AppText variant="caption" className="mt-1 text-danger-700 dark:text-danger-500">
              {errors.courseId.message}
            </AppText>
          ) : null}
        </View>

        {selectedCourse ? (
          <View>
            <AppText variant="label" className="mb-2 text-text-secondary">
              Batch
            </AppText>
            {courseDetail.isPending ? (
              <ActivityIndicator color={COLORS.accent[600]} style={{ alignSelf: 'flex-start' }} />
            ) : courseDetail.isError ? (
              <AppText variant="body" className="text-danger-700 dark:text-danger-500">
                {courseDetail.error.message}
              </AppText>
            ) : enrollableBatches.length === 0 ? (
              <AppText variant="body" className="text-text-secondary">
                This course has no open batch right now.
              </AppText>
            ) : (
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {enrollableBatches.map((batch) => (
                  <SelectableChip
                    key={batch.id}
                    label={`${batch.title} · ${formatNpr(batch.priceNpr)}`}
                    selected={batchId === batch.id}
                    onPress={() => handleSelectBatch(batch)}
                  />
                ))}
              </View>
            )}
          </View>
        ) : null}

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Payment method
          </AppText>
          {paymentMethods.isPending ? (
            <ActivityIndicator color={COLORS.accent[600]} style={{ alignSelf: 'flex-start' }} />
          ) : paymentMethods.isError ? (
            <AppText variant="body" className="text-danger-700 dark:text-danger-500">
              {paymentMethods.error.message}
            </AppText>
          ) : (
            <Controller
              control={control}
              name="paymentMethod"
              render={({ field }) => (
                <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                  {(paymentMethods.data ?? []).map((method) => (
                    <SelectableChip key={method.id} label={method.name} selected={field.value === method.id} onPress={() => field.onChange(method.id)} />
                  ))}
                </View>
              )}
            />
          )}
          {errors.paymentMethod ? (
            <AppText variant="caption" className="mt-2 text-danger-700 dark:text-danger-500">
              {errors.paymentMethod.message}
            </AppText>
          ) : null}
        </View>

        <Controller
          control={control}
          name="amountNpr"
          render={({ field }) => (
            <InputField
              label="Amount (NPR)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.amountNpr?.message}
              keyboardType="number-pad"
              placeholder="0"
            />
          )}
        />
        <AppText variant="caption" className="-mt-4 text-text-secondary">
          0 is a valid amount for a full scholarship or fee waiver.
        </AppText>

        <Controller
          control={control}
          name="payerName"
          render={({ field }) => (
            <InputField
              label="Payer name"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.payerName?.message}
              placeholder="Name on the payment"
            />
          )}
        />

        <Controller
          control={control}
          name="transactionReference"
          render={({ field }) => (
            <InputField
              label="Transaction reference (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.transactionReference?.message}
              placeholder="e.g. eSewa/bank reference"
            />
          )}
        />

        <Controller
          control={control}
          name="paymentDate"
          render={({ field }) => (
            <InputField
              label="Payment date"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.paymentDate?.message}
              placeholder="YYYY-MM-DD"
            />
          )}
        />

        <Controller
          control={control}
          name="internalNote"
          render={({ field }) => (
            <InputField
              label="Internal note (optional)"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.internalNote?.message}
              multiline
              maxLength={500}
              placeholder="Not visible to the student"
            />
          )}
        />

        <View>
          <AppText variant="label" className="mb-2 text-text-secondary">
            Proof
          </AppText>
          {proof ? (
            <View className="flex-row items-center" style={{ gap: 12 }}>
              <Image source={{ uri: proof.uri }} style={{ width: 64, height: 64, borderRadius: 8 }} />
              <Pressable onPress={() => setProof(null)}>
                <AppText variant="label" className="text-danger-700 dark:text-danger-500">
                  Remove
                </AppText>
              </Pressable>
            </View>
          ) : (
            <View className="flex-row" style={{ gap: 10 }}>
              <Button label="Take photo" variant="secondary" fullWidth={false} onPress={() => void pickProof('camera')} />
              <Button label="Choose from gallery" variant="secondary" fullWidth={false} onPress={() => void pickProof('library')} />
            </View>
          )}
          <AppText variant="caption" className="mt-2 text-text-secondary">
            Required to submit for review — a draft can be saved without it.
          </AppText>
          {proofError ? (
            <AppText variant="caption" className="mt-1 text-danger-700 dark:text-danger-500">
              {proofError}
            </AppText>
          ) : null}
        </View>

        {formError ? (
          <AppText variant="body" className="text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}

        <Button
          label="Submit for review"
          onPress={onSubmit('submitted')}
          loading={createSubmission.isPending && createSubmission.variables?.status === 'submitted'}
        />
        <Button
          label="Save as draft"
          variant="secondary"
          onPress={onSubmit('draft')}
          loading={createSubmission.isPending && createSubmission.variables?.status === 'draft'}
        />
      </ScrollView>

      <CoursePickerSheet visible={coursePickerOpen} onClose={() => setCoursePickerOpen(false)} onSelect={handleSelectCourse} />
    </KeyboardAvoidingView>
  );
}
