/**
 * Wire-level response envelope types, verified against
 * nepal-lms-mobile-redesign/API-CONTRACT.md and `app/Support/ApiResponse.php`
 * / `ApiExceptionRenderer.php` on the backend. These shapes are load-bearing
 * — the backend cannot change, so don't "simplify" them without re-checking
 * the contract doc.
 */

export type ApiMeta = {
  request_id: string;
  generated_at: string;
};

/** Single-resource envelope: `{ data, meta }`. */
export type ApiResponse<T> = {
  data: T;
  meta?: ApiMeta;
};

/** Bare `{ message }` envelope, optionally carrying a small `data` payload. */
export type ApiMessageResponse<T = undefined> = T extends undefined
  ? { message: string }
  : { message: string; data: T };

/** Paginated list envelope. */
export type ApiPaginatedResponse<T> = {
  data: T[];
  links: {
    first: string | null;
    last: string | null;
    prev: string | null;
    next: string | null;
  };
  meta: {
    current_page: number;
    from: number | null;
    last_page: number;
    path: string;
    per_page: number;
    to: number | null;
    total: number;
  };
};

/**
 * Signed/short-lived "destination" response (join a class, play a
 * recording, download a resource/receipt/proof). `Extra` carries the
 * endpoint-specific fields beyond `url`/`expires_at`.
 */
export type ApiDestinationResponse<Extra extends Record<string, unknown> = Record<string, never>> = {
  data: {
    url: string;
    expires_at: string;
  } & Extra;
};

/** The raw error JSON shape `ApiExceptionRenderer` produces. */
export type ApiErrorPayload = {
  message: string;
  code: string;
  request_id?: string;
  errors?: Record<string, string[]>;
};

/**
 * The ONLY error shape application code branches on — see
 * CODING-STANDARDS.md's "API client design pattern" section. Never parse
 * `error.message` to decide behavior; always check `error.code` against the
 * backend's stable machine codes.
 */
export type NormalizedApiError = {
  status: number;
  code: string;
  message: string;
  requestId?: string;
  validation?: Record<string, string[]>;
  retryable: boolean;
};

/** Stable machine codes from API-CONTRACT.md's error table — extend per-domain as new 409s are discovered. */
export const API_ERROR_CODES = {
  unauthenticated: 'unauthenticated',
  forbidden: 'forbidden',
  notFound: 'not_found',
  validationFailed: 'validation_failed',
  sessionExpired: 'session_expired',
  rateLimited: 'rate_limited',
  serverError: 'server_error',
  networkError: 'network_error',
} as const;
