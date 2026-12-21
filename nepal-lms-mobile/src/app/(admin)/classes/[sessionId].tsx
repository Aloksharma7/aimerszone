/**
 * `(teacher)/classes/[sessionId].tsx` is reused verbatim — see that file's
 * header comment. Its one previously-hardcoded `/(teacher)/attendance/...`
 * navigation now resolves the current portal at runtime and simply hides
 * that action outside the Teacher portal (Admin has no attendance register
 * screen of its own yet, out of scope for this build), so nothing here
 * needs a separate Admin-specific implementation.
 */
export { default } from '@/app/(teacher)/classes/[sessionId]';
