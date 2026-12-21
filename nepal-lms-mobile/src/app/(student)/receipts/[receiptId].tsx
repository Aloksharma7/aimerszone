import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DetailAppBar } from '@/components/ui/app-bar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import { API_ERROR_CODES } from '@/lib/api/contracts';
import { useDownloadReceiptMutation, useReceiptQuery } from '@/hooks/use-receipts';
import { resolveAssetUrl } from '@/lib/api/assets';
import { formatDate, formatNpr } from '@/lib/data/format';
import type { Receipt } from '@/types/lms';

function DetailRow({ label, value, numeric = false }: { label: string; value: string; numeric?: boolean }) {
  return (
    <View className="flex-row items-start justify-between border-t border-border py-3" style={{ gap: 12 }}>
      <AppText variant="caption" className="text-text-secondary">
        {label}
      </AppText>
      <AppText variant="body-emphasis" className="flex-1 text-right" numberOfLines={2} numeric={numeric}>
        {value}
      </AppText>
    </View>
  );
}

/** A payment has no server-exposed "receipt number" field (API-CONTRACT.md's `ApiReceipt` only carries `payment_reference`) — the closest stand-in, falling back to a short slice of the receipt id when even that's missing. */
function receiptNumber(receipt: Receipt): string {
  return receipt.paymentReference ?? receipt.id.slice(0, 8).toUpperCase();
}

/**
 * Receipt detail — DESIGN-SYSTEM.md §8.5. A single centered document-style
 * card mimicking the actual receipt (institution name, amount, date,
 * method, receipt number) with a full-width primary "Download PDF" button
 * pinned above the safe area. `GET /student/receipts/{receiptId}` 404s
 * (not 403) for a receipt that isn't this student's own.
 */
export default function ReceiptDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { receiptId } = useLocalSearchParams<{ receiptId: string }>();
  const receipt = useReceiptQuery(receiptId);
  const download = useDownloadReceiptMutation();

  async function handleDownload() {
    if (!receiptId) return;
    try {
      const destination = await download.mutateAsync(receiptId);
      // The backend returns this signed PDF link relative to the API
      // (MediaLinkService, nepal-lms-api) — a mobile app has no same-origin
      // proxy the way the web app does, so it has to be prefixed with the
      // real API origin before Linking can open it at all. This was the
      // exact reason the download button appeared to do nothing.
      const url = resolveAssetUrl(destination.url);
      if (!url) throw new Error('No download link was returned.');
      await Linking.openURL(url);
    } catch (error) {
      showToast((error as { message?: string })?.message ?? 'Unable to download this receipt right now.', 'danger');
    }
  }

  return (
    <View className="flex-1 bg-background">
      <DetailAppBar title="Receipt" onBack={() => router.back()} />

      {receipt.isPending ? (
        <View style={{ gap: 12 }} className="px-5 pt-6">
          <SkeletonBlock width="100%" height={220} radius={16} />
        </View>
      ) : receipt.isError ? (
        receipt.error.code === API_ERROR_CODES.notFound ? (
          <EmptyState icon="file-minus" title="Receipt not found" description="This receipt doesn't exist or isn't available to you." />
        ) : (
          <View className="flex-1 items-center justify-center px-8">
            <AppText variant="body" className="text-center text-danger-700">
              {receipt.error.message}
            </AppText>
            <Button label="Try again" onPress={() => receipt.refetch()} variant="secondary" fullWidth={false} className="mt-4" />
          </View>
        )
      ) : (
        <View className="flex-1 px-5 pt-6">
          {/* Document-style card — DESIGN-SYSTEM.md §8.5 calls out crisp
              borders and monospaced-feeling number alignment as the one
              deliberate exception to the app's usual soft-card treatment,
              since this is standing in for a real financial document. */}
          <View className="rounded-lg border border-border bg-surface p-5">
            <View className="items-center border-b border-border pb-5">
              <AppText variant="overline">AIMERS ZONE</AppText>
              <AppText variant="heading" className="mt-1">
                Payment receipt
              </AppText>
              <AppText variant="display" numeric className="mt-4">
                {formatNpr(receipt.data.amountNpr)}
              </AppText>
            </View>
            <View>
              <DetailRow label="Receipt number" value={receiptNumber(receipt.data)} numeric />
              <DetailRow label="Date issued" value={formatDate(receipt.data.issuedAt)} numeric />
              <DetailRow label="Student" value={[receipt.data.studentName, receipt.data.studentCode].filter(Boolean).join(' • ')} />
              <DetailRow
                label="Course"
                value={[receipt.data.courseTitle, receipt.data.batchTitle].filter(Boolean).join(' • ') || '—'}
              />
              <DetailRow label="Payment method" value={receipt.data.paymentMethod ?? '—'} />
            </View>
          </View>
        </View>
      )}

      {receipt.data ? (
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          className="border-t border-border bg-surface px-5 pt-4"
        >
          <Button label="Download PDF" leadingIcon="download" onPress={handleDownload} loading={download.isPending} />
        </View>
      ) : null}
    </View>
  );
}
