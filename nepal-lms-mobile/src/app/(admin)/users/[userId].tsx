import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip, StatusPill, type StatusTone } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import {
  useAdminUserActionMutation,
  useAdminUserQuery,
  useArchiveAdminUserMutation,
  useUpdateAdminUserMutation,
} from '@/hooks/use-admin-users';
import type { NormalizedApiError } from '@/lib/api/contracts';
import type { ApiAdminUserActionType } from '@/lib/data/api-dtos';
import { useSessionStore } from '@/lib/auth/session-store';
import { formatDate } from '@/lib/data/format';
import type { AdminRole, AdminUserDetail, AdminUserStatus } from '@/types/lms';

const STATUS_TONE: Record<AdminUserStatus, StatusTone> = {
  active: 'success',
  suspended: 'danger',
  pending: 'warning',
};

const STATUS_LABEL: Record<AdminUserStatus, string> = {
  active: 'Active',
  suspended: 'Suspended',
  pending: 'Pending',
};

const ROLE_LABEL: Record<AdminRole, string> = {
  student: 'Student',
  teacher: 'Teacher',
  staff: 'Staff',
  admin: 'Admin',
  super_admin: 'Super Admin',
};

const ROLE_OPTIONS: { value: AdminRole; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admin' },
  { value: 'super_admin', label: 'Super Admin' },
];

const ADMIN_TIER: AdminRole[] = ['admin', 'super_admin'];

/** `Admin\UserController::action()`'s `status` result strings, surfaced by lookup rather than shown raw. */
const ACTION_OUTCOME_LABEL: Record<string, string> = {
  reset_link_sent: 'A password-reset link was emailed to the account.',
  no_email_on_file: 'No email is on file — there is no address to send a reset link to.',
  sessions_revoked: 'All active sessions were signed out.',
  mfa_reset: 'Two-factor authentication was reset and all sessions were signed out.',
  active: 'The account was reactivated.',
  suspended: 'The account was suspended.',
};

const ACTION_LABEL: Record<ApiAdminUserActionType, string> = {
  'password-reset': 'Send password-reset link',
  'revoke-sessions': 'Sign out of all devices',
  'mfa-reset': 'Reset two-factor authentication',
  suspend: 'Suspend account',
  reactivate: 'Reactivate account',
};

const REASON_REQUIRED_ACTIONS: ApiAdminUserActionType[] = ['suspend', 'reactivate', 'mfa-reset'];

const editSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(120, 'Keep this under 120 characters'),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email').max(190, 'Keep this under 190 characters')]),
  mobile: z.union([
    z.literal(''),
    z.string().trim().min(7, 'Enter a valid mobile number').max(20, 'Keep this under 20 characters').regex(/^\+?[0-9\s-]+$/, 'Digits only'),
  ]),
  primaryRole: z.enum(['student', 'teacher', 'staff', 'admin', 'super_admin']),
  language: z.enum(['en', 'ne']),
});
type EditFormValues = z.infer<typeof editSchema>;

const EDIT_SERVER_FIELD_MAP: Record<string, keyof EditFormValues> = {
  name: 'name',
  email: 'email',
  mobile: 'mobile',
  primary_role: 'primaryRole',
  language: 'language',
};

function EditDetailsSheet({
  visible,
  onClose,
  user,
  isSelf,
  isSuperAdmin,
}: {
  visible: boolean;
  onClose: () => void;
  user: AdminUserDetail['user'];
  isSelf: boolean;
  isSuperAdmin: boolean;
}) {
  const update = useUpdateAdminUserMutation(user.id);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    watch,
    formState: { errors, dirtyFields },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: user.name,
      email: user.email ?? '',
      mobile: user.mobile ?? '',
      primaryRole: user.primaryRole,
      language: 'en',
    },
  });

  const selectedRole = watch('primaryRole');
  // An admin-tier actor editing their own account must not remove their own
  // admin-tier role — `UserController::update()`'s `self_demotion_blocked`
  // rule, gated here ahead of the round-trip rather than only after a 409.
  const selfDemotionRisk = isSelf && ADMIN_TIER.includes(user.primaryRole) && !ADMIN_TIER.includes(selectedRole);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    if (selfDemotionRisk) {
      setFormError('You cannot remove your own administrator role.');
      return;
    }
    // Only fields the administrator actually changed are sent — `update()`
    // treats `primary_role` as `sometimes`, but re-sending an *unchanged*
    // admin/super-admin role would still trip `admin_role_assignment_blocked`
    // for a non-Super-Admin editor if it were included every time.
    const payload: Record<string, string> = {};
    if (dirtyFields.name) payload.name = values.name;
    if (dirtyFields.email) payload.email = values.email;
    if (dirtyFields.mobile) payload.mobile = values.mobile;
    if (dirtyFields.primaryRole) payload.primaryRole = values.primaryRole;
    if (dirtyFields.language) payload.language = values.language;

    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    try {
      await update.mutateAsync(payload);
      showToast('Details updated.', 'success');
      onClose();
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'validation_failed' && apiError.validation) {
        for (const [serverField, messages] of Object.entries(apiError.validation)) {
          const formField = EDIT_SERVER_FIELD_MAP[serverField];
          if (formField && messages[0]) setError(formField, { message: messages[0] });
        }
        return;
      }
      // `self_demotion_blocked` (409) / `admin_role_assignment_blocked` (403) — verbatim, never paraphrased.
      setFormError(apiError.message);
    }
  });

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-4">
          Edit details
        </AppText>
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <InputField label="Full name" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.name?.message} maxLength={120} />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <InputField
              containerClassName="mt-4"
              label="Email"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.email?.message}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          )}
        />
        <Controller
          control={control}
          name="mobile"
          render={({ field }) => (
            <InputField
              containerClassName="mt-4"
              label="Mobile"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.mobile?.message}
              keyboardType="phone-pad"
              maxLength={20}
            />
          )}
        />
        <View className="mt-4">
          <AppText variant="label" className="mb-2 text-text-secondary">
            Role
          </AppText>
          <Controller
            control={control}
            name="primaryRole"
            render={({ field }) => (
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {ROLE_OPTIONS.map((role) => {
                  const adminTierChip = ADMIN_TIER.includes(role.value);
                  const disabled = (adminTierChip && !isSuperAdmin && role.value !== user.primaryRole) || (isSelf && ADMIN_TIER.includes(user.primaryRole) && !adminTierChip);
                  return (
                    <SelectableChip
                      key={role.value}
                      label={role.label}
                      selected={field.value === role.value}
                      onPress={disabled ? undefined : () => field.onChange(role.value)}
                      className={disabled ? 'opacity-40' : ''}
                    />
                  );
                })}
              </View>
            )}
          />
          {isSelf && ADMIN_TIER.includes(user.primaryRole) ? (
            <AppText variant="caption" className="mt-2 text-text-secondary">
              You cannot remove your own administrator role.
            </AppText>
          ) : !isSuperAdmin ? (
            <AppText variant="caption" className="mt-2 text-text-secondary">
              Only a Super Admin can grant an Admin or Super Admin role.
            </AppText>
          ) : null}
        </View>
        <View className="mt-4">
          <AppText variant="label" className="mb-2 text-text-secondary">
            Preferred language
          </AppText>
          <Controller
            control={control}
            name="language"
            render={({ field }) => (
              <View className="flex-row" style={{ gap: 8 }}>
                <SelectableChip label="English" selected={field.value === 'en'} onPress={() => field.onChange('en')} />
                <SelectableChip label="नेपाली" selected={field.value === 'ne'} onPress={() => field.onChange('ne')} />
              </View>
            )}
          />
        </View>
        {formError ? (
          <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Save changes" className="mt-5" onPress={onSubmit} loading={update.isPending} disabled={selfDemotionRisk} />
        <Button label="Cancel" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={update.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}

const actionSheetSchema = z.object({
  action: z.enum(['password-reset', 'revoke-sessions', 'mfa-reset', 'suspend', 'reactivate']),
  reason: z.string().trim().max(500, 'Keep this under 500 characters').optional(),
});
type ActionSheetValues = z.infer<typeof actionSheetSchema>;

function AccountActionSheet({
  visible,
  onClose,
  userId,
  status,
  isSelf,
}: {
  visible: boolean;
  onClose: () => void;
  userId: string;
  status: AdminUserStatus;
  isSelf: boolean;
}) {
  const action = useAdminUserActionMutation(userId);
  const [formError, setFormError] = useState<string | null>(null);

  const availableActions: ApiAdminUserActionType[] = [
    'password-reset',
    'revoke-sessions',
    ...(isSelf ? [] : (['mfa-reset'] as ApiAdminUserActionType[])),
    ...(status === 'suspended' ? (['reactivate'] as ApiAdminUserActionType[]) : isSelf ? [] : (['suspend'] as ApiAdminUserActionType[])),
  ];

  const {
    control,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors },
  } = useForm<ActionSheetValues>({
    resolver: zodResolver(actionSheetSchema),
    defaultValues: { action: availableActions[0] ?? 'password-reset', reason: '' },
  });

  const selectedAction = watch('action');
  const reasonRequired = REASON_REQUIRED_ACTIONS.includes(selectedAction);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    if (reasonRequired && !values.reason?.trim()) {
      setError('reason', { message: 'An operational reason is required for this action.' });
      return;
    }
    try {
      const outcome = await action.mutateAsync({ action: values.action, reason: values.reason || undefined });
      showToast(ACTION_OUTCOME_LABEL[outcome.status] ?? 'Done.', 'success');
      reset();
      onClose();
    } catch (error) {
      // `reason_required` (422) / `self_action_blocked`, `user_has_active_access`,
      // `user_is_sole_batch_teacher` (all 409) — surfaced verbatim.
      setFormError((error as NormalizedApiError).message);
    }
  });

  if (availableActions.length === 0) return null;

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-4">
          Account actions
        </AppText>
        <Controller
          control={control}
          name="action"
          render={({ field }) => (
            <View style={{ gap: 8 }}>
              {availableActions.map((option) => (
                <SelectableChip key={option} label={ACTION_LABEL[option]} selected={field.value === option} onPress={() => field.onChange(option)} />
              ))}
            </View>
          )}
        />
        <Controller
          control={control}
          name="reason"
          render={({ field }) => (
            <InputField
              containerClassName="mt-4"
              label={reasonRequired ? 'Reason (required)' : 'Reason (optional)'}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.reason?.message}
              multiline
              maxLength={500}
              placeholder="Why is this needed? (audited)"
            />
          )}
        />
        {formError ? (
          <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Submit" className="mt-4" onPress={onSubmit} loading={action.isPending} />
        <Button label="Never mind" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={action.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}

function ArchiveSheet({ visible, onClose, userId, onArchived }: { visible: boolean; onClose: () => void; userId: string; onArchived: () => void }) {
  const archive = useArchiveAdminUserMutation(userId);
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  async function handleConfirm() {
    setFormError(null);
    try {
      const result = await archive.mutateAsync(reason.trim() || undefined);
      showToast(result.message, 'success');
      onArchived();
    } catch (error) {
      // `cannot_archive_self` / `last_administrator` / `user_has_active_access` /
      // `user_is_sole_batch_teacher` (all 409) — surfaced verbatim.
      setFormError((error as NormalizedApiError).message);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <AppText variant="heading-sm" className="mb-2">
          Archive account
        </AppText>
        <AppText variant="body" className="mb-4 text-text-secondary">
          This is a soft, reversible archive — not a permanent delete. Payment history and audit entries are unaffected, and support can restore the account later.
        </AppText>
        <InputField label="Reason (optional)" value={reason} onChangeText={setReason} multiline maxLength={500} placeholder="Why is this account being archived? (audited)" />
        {formError ? (
          <AppText variant="body" className="mt-3 text-danger-700 dark:text-danger-500">
            {formError}
          </AppText>
        ) : null}
        <Button label="Archive account" variant="destructive" className="mt-4" onPress={handleConfirm} loading={archive.isPending} />
        <Button label="Cancel" variant="secondary" className="mb-2 mt-3" onPress={onClose} disabled={archive.isPending} />
      </ScrollView>
    </BottomSheet>
  );
}

/**
 * User detail — `GET /admin/users/{user}` (`Admin\UserController::show()`).
 * Every account-lifecycle action from `action()`/`destroy()` lives behind
 * its own confirm sheet (mirrors the Staff Student detail's
 * "Account assistance" sheet pattern), each requiring a reason exactly
 * where the backend does, with every named error code surfaced verbatim.
 */
export default function AdminUserDetailScreen() {
  const router = useRouter();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const currentUser = useSessionStore((state) => state.user);
  const roles = useSessionStore((state) => state.roles);
  const isSuperAdmin = roles.map((role) => role.toLowerCase()).includes('super_admin');
  const detail = useAdminUserQuery(userId);
  const [editOpen, setEditOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  if (!userId) return null;

  const isSelf = currentUser?.id === userId;

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="User" onBack={() => router.back()} trailingIcon="edit-2" onPressTrailing={() => setEditOpen(true)} />

      {detail.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={120} radius={22} />
          <SkeletonBlock width="100%" height={160} radius={16} />
        </View>
      ) : detail.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {detail.error.message}
          </AppText>
          <Button label="Try again" onPress={() => detail.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          <Card variant="hero">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-3">
                <AppText variant="heading-sm" numberOfLines={2}>
                  {detail.data.user.name}
                </AppText>
                <AppText variant="caption" className="mt-0.5">
                  {ROLE_LABEL[detail.data.user.primaryRole]}
                  {detail.data.user.studentCode ? ` · ${detail.data.user.studentCode}` : ''}
                </AppText>
              </View>
              <StatusPill label={STATUS_LABEL[detail.data.user.status]} tone={STATUS_TONE[detail.data.user.status]} />
            </View>
            <View className="mt-3" style={{ gap: 2 }}>
              <AppText variant="body" className="text-text-secondary">
                {detail.data.user.email ?? 'No email on file'}
              </AppText>
              <AppText variant="body" className="text-text-secondary">
                {detail.data.user.mobile ?? 'No mobile on file'}
              </AppText>
            </View>
            <View className="mt-3 flex-row" style={{ gap: 8 }}>
              <StatusPill label={detail.data.user.mfaEnabled ? '2FA on' : '2FA off'} tone={detail.data.user.mfaEnabled ? 'success' : 'info'} />
              <StatusPill label={detail.data.user.emailVerified ? 'Email verified' : 'Email unverified'} tone={detail.data.user.emailVerified ? 'success' : 'warning'} />
            </View>
          </Card>

          <InsetGroup>
            <ListRow title="Active enrollments" trailing={<AppText variant="body" numeric>{detail.data.metrics.activeEnrollments}</AppText>} />
            <ListRow title="Approved payments" trailing={<AppText variant="body" numeric>{detail.data.metrics.approvedPayments}</AppText>} />
            <ListRow title="Learning progress" trailing={<AppText variant="body" numeric>{detail.data.metrics.learningProgressPercent}%</AppText>} />
            <ListRow title="Last sign-in" trailing={<AppText variant="body">{detail.data.metrics.lastSignInLabel}</AppText>} />
          </InsetGroup>

          {detail.data.enrollments.length > 0 ? (
            <View>
              <AppText variant="heading" className="mb-3">
                Enrollments
              </AppText>
              <InsetGroup>
                {detail.data.enrollments.map((enrollment) => (
                  <ListRow
                    key={enrollment.id}
                    title={enrollment.courseTitle}
                    subtitle={`${enrollment.batchTitle} · ${enrollment.basisLabel}`}
                    trailing={<AppText variant="caption">{enrollment.status}</AppText>}
                  />
                ))}
              </InsetGroup>
            </View>
          ) : null}

          {detail.data.activity.length > 0 ? (
            <View>
              <AppText variant="heading" className="mb-3">
                Recent activity
              </AppText>
              <InsetGroup>
                {detail.data.activity.map((entry) => (
                  <ListRow
                    key={entry.id}
                    title={entry.action}
                    subtitle={entry.detail || undefined}
                    titleNumberOfLines={2}
                    trailing={
                      <AppText variant="caption" className="text-text-muted">
                        {formatDate(entry.occurredAt)}
                      </AppText>
                    }
                  />
                ))}
              </InsetGroup>
            </View>
          ) : null}

          <View style={{ gap: 10 }}>
            <Button label="Account actions" variant="secondary" onPress={() => setActionsOpen(true)} />
            {isSelf ? (
              <AppText variant="caption" className="text-center text-text-secondary">
                You cannot archive your own account.
              </AppText>
            ) : (
              <Button label="Archive account" variant="destructive-outline" onPress={() => setArchiveOpen(true)} />
            )}
          </View>
        </ScrollView>
      )}

      {detail.data ? (
        <>
          <EditDetailsSheet visible={editOpen} onClose={() => setEditOpen(false)} user={detail.data.user} isSelf={isSelf} isSuperAdmin={isSuperAdmin} />
          <AccountActionSheet visible={actionsOpen} onClose={() => setActionsOpen(false)} userId={userId} status={detail.data.user.status} isSelf={isSelf} />
          <ArchiveSheet
            visible={archiveOpen}
            onClose={() => setArchiveOpen(false)}
            userId={userId}
            onArchived={() => {
              setArchiveOpen(false);
              router.back();
            }}
          />
        </>
      ) : null}
    </View>
  );
}
