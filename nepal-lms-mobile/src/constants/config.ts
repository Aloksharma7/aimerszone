/**
 * `EXPO_PUBLIC_`-prefixed vars are build-time-inlined and public by
 * construction — nothing secret goes here. The API's own Bearer-token auth
 * is the actual security boundary, not URL secrecy. See .env.example.
 */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');

if (!API_BASE_URL && !__DEV__) {
  // Fail loudly in a production build rather than silently hitting a
  // relative "" base URL — this should never happen if EAS build env vars
  // are configured correctly.
  console.error('EXPO_PUBLIC_API_BASE_URL is not set.');
}

/** `/api/v1` is appended once here — every lib/data/*.ts function path starts after this. */
export const API_V1_URL = `${API_BASE_URL}/api/v1`;

/**
 * Generic placeholder blurhash for network images before their real
 * blurhash (if the backend ever starts returning one) is available. Kept
 * identical across the app so every skeleton-to-image transition looks the
 * same. See CODING-STANDARDS.md's "Images" performance rule.
 */
export const IMAGE_PLACEHOLDER_BLURHASH = 'L6PZfSi_.AyE_3t7t7R**0o#DgR4';
