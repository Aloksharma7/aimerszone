/** Date/duration/file-size formatting helpers shared across screens. */

export function formatDate(iso: string | null | undefined, options?: Intl.DateTimeFormatOptions): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', options ?? { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(date);
}

/** "Starts in 12 min" / "Started 3 min ago" style relative strings for live/soon class cards. */
export function formatRelativeToNow(iso: string): string {
  const target = new Date(iso).getTime();
  const diffMs = target - Date.now();
  const diffMin = Math.round(diffMs / 60000);
  if (Math.abs(diffMin) < 1) return 'Now';
  if (diffMin > 0) {
    if (diffMin < 60) return `Starts in ${diffMin} min`;
    const hours = Math.round(diffMin / 60);
    return `Starts in ${hours} hr${hours === 1 ? '' : 's'}`;
  }
  const pastMin = Math.abs(diffMin);
  if (pastMin < 60) return `Started ${pastMin} min ago`;
  const hours = Math.round(pastMin / 60);
  return `Started ${hours} hr${hours === 1 ? '' : 's'} ago`;
}

export function formatDurationSeconds(totalSeconds: number | null | undefined): string {
  if (!totalSeconds || totalSeconds <= 0) return '—';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

/** Money amounts always render with the app's tabular-numeral rule (DESIGN-SYSTEM.md §3.1) at the call site's <AppText>; this just formats the digits. */
export function formatNpr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '—';
  return `Rs. ${amount.toLocaleString('en-US')}`;
}
