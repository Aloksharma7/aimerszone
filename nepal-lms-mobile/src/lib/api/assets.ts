import { API_BASE_URL } from '@/constants/config';

/**
 * The media-URL-prefixing fix — API-CONTRACT.md's "read this before
 * rendering any image/link" section. Every media/thumbnail/avatar/signed
 * URL the backend returns is origin-relative (`/storage/...`,
 * `/media/...?signature=...`), which is correct for the web app (proxied
 * through Next.js on the browser's own origin) but meaningless to a mobile
 * app with no "current origin." Every place a URL like this is rendered
 * (`<Image source={{ uri }} />`, `Linking.openURL()`, a download call) MUST
 * pass it through this function first. Already-absolute URLs pass through
 * unchanged.
 */
export function resolveAssetUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
