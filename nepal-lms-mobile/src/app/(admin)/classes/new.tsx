/**
 * `(teacher)/classes/new.tsx` is already portal-agnostic — it only calls
 * `router.back()` on success and never hardcodes a `/(teacher)/...` path,
 * so Admin reuses it verbatim rather than duplicating the form. See
 * `(admin)/classes/index.tsx`'s comment for why the underlying
 * `GET/POST /teacher/classes` calls it makes work correctly for an admin
 * account.
 */
export { default } from '@/app/(teacher)/classes/new';
