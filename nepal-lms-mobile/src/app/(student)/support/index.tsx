import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DetailAppBar } from '@/components/ui/app-bar';
import { StatusPill, type StatusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InsetGroup } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListRow } from '@/components/ui/list-row';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useSupportOverviewQuery } from '@/hooks/use-support';
import { formatDate } from '@/lib/data/format';
import type { SupportContact, SupportFaq, SupportTicket, SupportTicketStatus } from '@/types/lms';

const TICKET_STATUS_LABEL: Record<SupportTicketStatus, string> = {
  open: 'Open',
  pending: 'Pending',
  resolved: 'Resolved',
  closed: 'Closed',
};

const TICKET_STATUS_TONE: Record<SupportTicketStatus, StatusTone> = {
  open: 'info',
  pending: 'warning',
  resolved: 'success',
  closed: 'info',
};

/** Digits only — `wa.me` rejects a leading `+` or any formatting punctuation. */
function toWhatsappDigits(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

function ContactSection({ contact }: { contact: SupportContact }) {
  const rows: React.ReactNode[] = [];

  if (contact.phone) {
    rows.push(
      <ListRow
        key="phone"
        title="Call us"
        subtitle={contact.phone}
        leading={<Feather name="phone" size={20} color={COLORS.accent[600]} />}
        onPress={() => void Linking.openURL(`tel:${contact.phone}`)}
      />,
    );
  }
  if (contact.whatsapp) {
    rows.push(
      <ListRow
        key="whatsapp"
        title="WhatsApp"
        subtitle={contact.whatsapp}
        leading={<Feather name="message-circle" size={20} color={COLORS.accent[600]} />}
        onPress={() => void Linking.openURL(`https://wa.me/${toWhatsappDigits(contact.whatsapp as string)}`)}
      />,
    );
  }
  if (contact.email) {
    rows.push(
      <ListRow
        key="email"
        title="Email us"
        subtitle={contact.email}
        leading={<Feather name="mail" size={20} color={COLORS.accent[600]} />}
        onPress={() => void Linking.openURL(`mailto:${contact.email}`)}
      />,
    );
  }
  if (contact.hours) {
    rows.push(
      <ListRow
        key="hours"
        title="Support hours"
        subtitle={contact.hours}
        leading={<Feather name="clock" size={20} color={COLORS.accent[600]} />}
      />,
    );
  }

  if (rows.length === 0) return null;

  return (
    <View>
      <AppText variant="heading" className="mb-3">
        Contact us
      </AppText>
      <InsetGroup>{rows}</InsetGroup>
    </View>
  );
}

function FaqRow({ faq, expanded, onToggle }: { faq: SupportFaq; expanded: boolean; onToggle: () => void }) {
  const { textSecondary } = useThemeColors();
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      className="px-4 py-3 active:bg-surface-sunken"
    >
      <View className="flex-row items-center" style={{ gap: 12 }}>
        <AppText variant="body-emphasis" className="flex-1">
          {faq.question}
        </AppText>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={textSecondary} />
      </View>
      {expanded ? (
        <AppText variant="body" className="mt-2 text-text-secondary">
          {faq.answer}
        </AppText>
      ) : null}
    </Pressable>
  );
}

function FaqSection({ faqs }: { faqs: SupportFaq[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  if (faqs.length === 0) return null;

  return (
    <View>
      <AppText variant="heading" className="mb-3">
        Frequently asked questions
      </AppText>
      <InsetGroup>
        {faqs.map((faq) => (
          <FaqRow
            key={faq.id}
            faq={faq}
            expanded={expandedId === faq.id}
            onToggle={() => setExpandedId((current) => (current === faq.id ? null : faq.id))}
          />
        ))}
      </InsetGroup>
    </View>
  );
}

function TicketsSection({ tickets }: { tickets: SupportTicket[] }) {
  return (
    <View>
      <AppText variant="heading" className="mb-3">
        My tickets
      </AppText>
      {tickets.length === 0 ? (
        <AppText variant="body" className="text-text-secondary">
          You haven&apos;t raised any support tickets yet.
        </AppText>
      ) : (
        <InsetGroup>
          {tickets.map((ticket) => (
            <ListRow
              key={ticket.id}
              title={ticket.subject}
              subtitle={`${ticket.reference} • ${formatDate(ticket.createdAt)}${
                ticket.replyCount > 0 ? ` • ${ticket.replyCount} ${ticket.replyCount === 1 ? 'reply' : 'replies'}` : ''
              }`}
              trailing={<StatusPill label={TICKET_STATUS_LABEL[ticket.status]} tone={TICKET_STATUS_TONE[ticket.status]} />}
            />
          ))}
        </InsetGroup>
      )}
    </View>
  );
}

/**
 * Support — DESIGN-SYSTEM.md §8.8. Real `GET /student/support` (combined
 * contact/FAQs/tickets overview). No ticket-thread detail screen exists —
 * API-CONTRACT.md's confirmed backend limitation (`support.view` 403s real
 * students) — so ticket rows are informational only, no chevron/tap-through.
 */
export default function SupportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { enrollmentId } = useLocalSearchParams<{ enrollmentId?: string }>();
  const support = useSupportOverviewQuery();

  const hasAnyContent = useMemo(() => {
    if (!support.data) return false;
    const { contact, faqs, tickets } = support.data;
    return Boolean(contact.phone || contact.whatsapp || contact.email || contact.hours || faqs.length || tickets.length);
  }, [support.data]);

  function handleNewTicket() {
    if (enrollmentId) {
      router.push({ pathname: '/(student)/support/new-ticket', params: { enrollmentId } });
    } else {
      router.push('/(student)/support/new-ticket');
    }
  }

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Support" onBack={() => router.back()} />

      {support.isPending ? (
        <View style={{ gap: 16 }} className="px-5 pt-6">
          <SkeletonBlock width="100%" height={140} radius={16} />
          <SkeletonBlock width="100%" height={180} radius={16} />
          <SkeletonBlock width="100%" height={100} radius={16} />
        </View>
      ) : support.isError ? (
        <View className="flex-1 items-center justify-center px-8">
          <AppText variant="body" className="text-center text-danger-700">
            {support.error.message}
          </AppText>
          <Button label="Try again" onPress={() => support.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
        </View>
      ) : !hasAnyContent ? (
        <EmptyState
          icon="life-buoy"
          title="Support isn't set up yet"
          description="Contact details and FAQs aren't available right now. You can still raise a new ticket."
        />
      ) : (
        <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32, gap: 24 }}>
          <ContactSection contact={support.data.contact} />
          <FaqSection faqs={support.data.faqs} />
          <TicketsSection tickets={support.data.tickets} />
        </ScrollView>
      )}

      <View style={{ paddingBottom: Math.max(insets.bottom, 16) }} className="border-t border-border bg-surface px-5 pt-4">
        <Button label="New ticket" leadingIcon="edit-3" onPress={handleNewTicket} />
      </View>
    </View>
  );
}
