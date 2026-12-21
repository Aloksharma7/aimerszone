/**
 * Role/portal_home -> portal route mapping. Per API-CONTRACT.md's note on
 * `/auth/mobile-login` and `/auth/me`: the backend already computes
 * `portal_home` (its own `preferredPortalHome()`-equivalent) — prefer it
 * over recomputing the decision from `roles[]` client-side. The exact wire
 * value of `portal_home` wasn't given as a literal example in
 * API-CONTRACT.md, so this maps the plausible slugs and falls back to the
 * first matching role, then to Student. Confirm the real value against a
 * live login response and adjust PORTAL_HOME_ROUTES's keys if needed —
 * flagged in BUILD-LOG-PHASE1.md.
 */
// These bare group paths ARE the correct, valid route strings — confirmed
// against Expo Router's own generated `.expo/types/router.d.ts`, which lists
// exactly `/(student)/(tabs)`, `/(teacher)`, `/(staff)`, `/(admin)` (each
// collapsing to their group's index screen internally; no literal `/index`
// suffix is a valid href for a route group here). An earlier pass wrongly
// appended `/index` to these on a mistaken theory about the crash below —
// that produced an invalid route ("this screen doesn't exist") and has been
// reverted. The real cause of the "Maximum update depth exceeded" crash at
// the login-to-portal handoff is still open — see `use-require-portal-role.tsx`.
export const PORTAL_HOME_ROUTES = {
  student: '/(student)/(tabs)',
  teacher: '/(teacher)',
  staff: '/(staff)',
  admin: '/(admin)',
} as const;

export type PortalKey = keyof typeof PORTAL_HOME_ROUTES;

export function resolvePortalHomeRoute(portalHome: string | null, roles: string[]): string {
  // The backend's real wire value (confirmed against `RoleKey::portalHome()`
  // in nepal-lms-api) is a full path like "/student/dashboard", not a bare
  // slug — only the first segment is the portal key. Stripping just the
  // leading slash (the old logic) left "student/dashboard", which never
  // matched a `PORTAL_HOME_ROUTES` key, so the backend's own routing
  // decision was silently ignored on every call and this always fell
  // through to the roles-based guess below.
  const firstSegment = portalHome?.toLowerCase().replace(/^\/+/, '').split('/')[0] as PortalKey | undefined;
  if (firstSegment && PORTAL_HOME_ROUTES[firstSegment]) {
    return PORTAL_HOME_ROUTES[firstSegment];
  }
  // `super_admin` (RoleKey::SuperAdmin) has no route of its own — it shares
  // the admin portal, same as the backend's own `portalHome()` mapping.
  const normalizedRoles = roles.map((role) => (role.toLowerCase() === 'super_admin' ? 'admin' : role.toLowerCase()));
  const matchedRole = normalizedRoles.find((role): role is PortalKey => role in PORTAL_HOME_ROUTES);
  return matchedRole ? PORTAL_HOME_ROUTES[matchedRole] : PORTAL_HOME_ROUTES.student;
}
