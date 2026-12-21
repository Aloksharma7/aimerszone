import { zodResolver } from '@hookform/resolvers/zod';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { DetailAppBar } from '@/components/ui/app-bar';
import { SelectableChip, StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, InsetGroup } from '@/components/ui/card';
import { InputField } from '@/components/ui/input';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { TICKET_PRIORITY_LABEL, TICKET_PRIORITY_TONE, TICKET_STATUS_LABEL, TICKET_STATUS_TONE } from '@/components/support/ticket-badges';
import { useThemeColors } from '@/hooks/use-theme-colors';
import {
  useReplySupportInboxTicketMutation,
  useSupportInboxAssigneesQuery,
  useSupportInboxTicketQuery,
  useUpdateSupportInboxTicketMutation,
} from '@/hooks/use-support-inbox';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { formatDate, formatTime } from '@/lib/data/format';
import type { SupportInboxMessage, SupportInboxTicketPriority, SupportInboxTicketStatus } from '@/types/lms';

const STATUS_OPTIONS: SupportInboxTicketStatus[] = ['open', 'pending', 'resolved', 'closed'];
const PRIORITY_OPTIONS: SupportInboxTicketPriority[] = ['low', 'normal', 'high'];

const replySchema = z.object({
  body: z.string().trim().min(2, 'At least 2 characters').max(4000, 'Keep this under 4,000 characters'),
  isInternal: z.boolean(),
});

type ReplyFormValues = z.infer<typeof replySchema>;

function MessageBubble({ message }: { message: SupportInboxMessage }) {
  return (
    <View
      className={`rounded-md border p-3 ${
        message.isInternal ? 'border-warning-500 bg-warning-100 dark:bg-warning-500/[0.12]' : 'border-border bg-surface'
      }`}
    >
      <View className="flex-row items-center justify-between">
        <AppText variant="label" className={message.fromStudent ? 'text-accent-600 dark:text-accent-500' : 'text-text-secondary'}>
          {message.authorName} {message.fromStudent ? '· Student' : '· Staff'}
        </AppText>
        {message.isInternal ? (
          <StatusPill label="Internal note" tone="warning" />
        ) : (
          <AppText variant="caption" numeric>
            {formatDate(message.createdAt)} {formatTime(message.createdAt)}
          </AppText>
        )}
      </View>
      <AppText variant="body" className="mt-1.5">
        {message.body}
      </AppText>
      {message.isInternal ? (
        <AppText variant="caption" numeric className="mt-1.5">
          {formatDate(message.createdAt)} {formatTime(message.createdAt)}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * Support ticket detail — full thread. `GET /support/tickets/{ticket}`
 * (`Support\TicketController::show()`). `canManage` (the backend's own
 * `support.manage` gate check, already evaluated server-side) hides — not
 * just disables — the internal-note reply toggle and the entire
 * status/priority/assignee/resolution-note section for a viewer without it.
 * Posting a reply (`POST /support/tickets/{id}/messages`) and updating
 * ticket fields (`PATCH /support/tickets/{id}`) are two independent actions
 * against two separate mutations, matching the backend's own separation
 * (`reply()` vs `update()`) — sending a reply never also silently changes
 * status/priority/assignee beyond the backend's own auto-advance-to-pending
 * rule, which is never duplicated client-side.
 */
export default function SupportInboxTicketDetailScreen() {
  const router = useRouter();
  const { ticketId } = useLocalSearchParams<{ ticketId: string }>();
  const { textMuted } = useThemeColors();
  const ticket = useSupportInboxTicketQuery(ticketId);
  const reply = useReplySupportInboxTicketMutation(ticketId as string);
  const update = useUpdateSupportInboxTicketMutation(ticketId as string);

  const canManage = ticket.data?.canManage ?? false;
  const assignees = useSupportInboxAssigneesQuery(canManage);

  const [replyError, setReplyError] = useState<string | null>(null);
  const [manageError, setManageError] = useState<string | null>(null);
  const [statusValue, setStatusValue] = useState<SupportInboxTicketStatus | null>(null);
  const [priorityValue, setPriorityValue] = useState<SupportInboxTicketPriority | null>(null);
  const [assignedTo, setAssignedTo] = useState<string | null | undefined>(undefined);
  const [resolutionNote, setResolutionNote] = useState('');

  // Seed the manage-section local state from the fetched ticket once it
  // arrives (and again if a fresher copy lands after a mutation) — a plain
  // effect rather than reading `ticket.data` directly in these controls'
  // `value` props, so a person's in-progress edit isn't clobbered by every
  // background refetch.
  useEffect(() => {
    if (!ticket.data) return;
    setStatusValue((current) => current ?? ticket.data.status);
    setPriorityValue((current) => current ?? ticket.data.priority);
    setResolutionNote((current) => (current ? current : (ticket.data.resolutionNote ?? '')));
  }, [ticket.data]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReplyFormValues>({
    resolver: zodResolver(replySchema),
    defaultValues: { body: '', isInternal: false },
  });

  const onSubmitReply = handleSubmit(async (values) => {
    setReplyError(null);
    try {
      await reply.mutateAsync({ body: values.body.trim(), isInternal: canManage ? values.isInternal : false });
      reset({ body: '', isInternal: false });
      showToast(values.isInternal ? 'Internal note added.' : 'Reply sent.', 'success');
    } catch (error) {
      const apiError = error as NormalizedApiError;
      if (apiError.code === 'validation_failed' && apiError.validation) {
        setReplyError(Object.values(apiError.validation)[0]?.[0] ?? apiError.message);
        return;
      }
      setReplyError(apiError.message);
    }
  });

  async function handleSaveChanges() {
    setManageError(null);
    try {
      await update.mutateAsync({
        status: statusValue ?? undefined,
        priority: priorityValue ?? undefined,
        assignedTo: assignedTo === undefined ? undefined : assignedTo,
        resolutionNote: resolutionNote.trim() ? resolutionNote.trim() : null,
      });
      showToast('Ticket updated.', 'success');
    } catch (error) {
      const apiError = error as NormalizedApiError;
      setManageError(apiError.message);
    }
  }

  if (!ticketId) return null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <DetailAppBar title={ticket.data?.reference ?? 'Ticket'} onBack={() => router.back()} />

      {ticket.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-4">
          <SkeletonBlock width="100%" height={120} radius={22} />
          <SkeletonBlock width="100%" height={160} radius={16} />
        </View>
      ) : ticket.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700 dark:text-danger-500">
            {ticket.error.message}
          </AppText>
          <Button label="Try again" onPress={() => ticket.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <Card variant="hero">
            <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
              <AppText variant="heading-sm" className="flex-1">
                {ticket.data.subject}
              </AppText>
              <StatusPill label={TICKET_STATUS_LABEL[ticket.data.status]} tone={TICKET_STATUS_TONE[ticket.data.status]} />
            </View>
            <View className="mt-2 flex-row items-center" style={{ gap: 8 }}>
              <StatusPill label={TICKET_PRIORITY_LABEL[ticket.data.priority]} tone={TICKET_PRIORITY_TONE[ticket.data.priority]} />
              <AppText variant="caption" className="text-text-secondary">
                {ticket.data.reference}
              </AppText>
            </View>
            <AppText variant="body" className="mt-3">
              {ticket.data.message}
            </AppText>
          </Card>

          <InsetGroup>
            <ListRow title="Student" trailing={<AppText variant="body">{ticket.data.studentName}</AppText>} />
            {ticket.data.courseTitle ? <ListRow title="Course" trailing={<AppText variant="body" numberOfLines={1}>{ticket.data.courseTitle}</AppText>} /> : null}
            {ticket.data.email ? <ListRow title="Email" trailing={<AppText variant="body">{ticket.data.email}</AppText>} /> : null}
            {ticket.data.mobile ? <ListRow title="Mobile" trailing={<AppText variant="body">{ticket.data.mobile}</AppText>} /> : null}
            <ListRow title="Assigned to" trailing={<AppText variant="body">{ticket.data.assigneeName ?? 'Unassigned'}</AppText>} />
            <ListRow title="Raised" trailing={<AppText variant="body" numeric>{formatDate(ticket.data.createdAt)}</AppText>} />
          </InsetGroup>

          {ticket.data.resolutionNote ? (
            <View>
              <AppText variant="label" className="mb-2 text-text-secondary">
                Resolution note
              </AppText>
              <Card variant="standard">
                <AppText variant="body">{ticket.data.resolutionNote}</AppText>
              </Card>
            </View>
          ) : null}

          <View>
            <AppText variant="heading" className="mb-3">
              Conversation
            </AppText>
            {ticket.data.messages.length === 0 ? (
              <AppText variant="body" className="text-text-secondary">
                No replies yet.
              </AppText>
            ) : (
              <View style={{ gap: 10 }}>
                {ticket.data.messages.map((message) => (
                  <MessageBubble key={message.id} message={message} />
                ))}
              </View>
            )}
          </View>

          {canManage ? (
            <View style={{ gap: 16 }}>
              <AppText variant="heading">Manage ticket</AppText>

              <View>
                <AppText variant="label" className="mb-2 text-text-secondary">
                  Status
                </AppText>
                <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                  {STATUS_OPTIONS.map((option) => (
                    <SelectableChip
                      key={option}
                      label={TICKET_STATUS_LABEL[option]}
                      selected={statusValue === option}
                      onPress={() => setStatusValue(option)}
                    />
                  ))}
                </View>
              </View>

              <View>
                <AppText variant="label" className="mb-2 text-text-secondary">
                  Priority
                </AppText>
                <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                  {PRIORITY_OPTIONS.map((option) => (
                    <SelectableChip
                      key={option}
                      label={TICKET_PRIORITY_LABEL[option]}
                      selected={priorityValue === option}
                      onPress={() => setPriorityValue(option)}
                    />
                  ))}
                </View>
              </View>

              <View>
                <AppText variant="label" className="mb-2 text-text-secondary">
                  Assignee
                </AppText>
                {/*
                  `TicketController::summary()` only ever returns
                  `assignee_name`, never the assignee's id — so until this
                  picker is touched, "currently selected" is inferred by
                  matching that name against `GET /support/assignees`'
                  `{ id, name }` list rather than a real id comparison. Two
                  staff sharing an identical name would be indistinguishable
                  here; a real fix would need the backend to also return
                  `assigned_to`, which it doesn't today.
                */}
                {assignees.isPending ? (
                  <AppText variant="caption" className="text-text-muted">
                    Loading staff…
                  </AppText>
                ) : assignees.isError ? (
                  <AppText variant="caption" className="text-danger-700 dark:text-danger-500">
                    {assignees.error.message}
                  </AppText>
                ) : (
                  <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                    <SelectableChip
                      label="Unassigned"
                      selected={(assignedTo === undefined ? ticket.data.assigneeName === null : assignedTo === null)}
                      onPress={() => setAssignedTo(null)}
                    />
                    {assignees.data.map((assignee) => (
                      <SelectableChip
                        key={assignee.id}
                        label={assignee.name}
                        selected={assignedTo === undefined ? ticket.data.assigneeName === assignee.name : assignedTo === assignee.id}
                        onPress={() => setAssignedTo(assignee.id)}
                      />
                    ))}
                  </View>
                )}
              </View>

              <InputField
                label="Resolution note (optional)"
                value={resolutionNote}
                onChangeText={setResolutionNote}
                multiline
                maxLength={2000}
                placeholder="What was done to resolve this?"
              />

              {manageError ? (
                <AppText variant="body" className="text-danger-700 dark:text-danger-500">
                  {manageError}
                </AppText>
              ) : null}

              <Button label="Save changes" variant="secondary" onPress={handleSaveChanges} loading={update.isPending} />
            </View>
          ) : null}

          <View style={{ gap: 12 }}>
            <AppText variant="heading">Reply</AppText>
            <Controller
              control={control}
              name="body"
              render={({ field }) => (
                <InputField
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.body?.message}
                  multiline
                  maxLength={4000}
                  placeholder={canManage ? 'Reply to the student, or check "Internal note" to leave a note staff-only' : 'Write a reply'}
                />
              )}
            />
            {canManage ? (
              <Controller
                control={control}
                name="isInternal"
                render={({ field }) => (
                  <View className="flex-row items-center" style={{ gap: 8 }}>
                    <SelectableChip label="Internal note" selected={field.value} onPress={() => field.onChange(!field.value)} />
                    <Feather name="lock" size={14} color={textMuted} />
                    <AppText variant="caption" className="text-text-muted">
                      Only staff can see this
                    </AppText>
                  </View>
                )}
              />
            ) : null}
            {replyError ? (
              <AppText variant="body" className="text-danger-700 dark:text-danger-500">
                {replyError}
              </AppText>
            ) : null}
            <Button label="Send" onPress={onSubmitReply} loading={reply.isPending} />
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}
