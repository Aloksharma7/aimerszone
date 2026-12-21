import type { Href } from 'expo-router';

import { ClassesListScreen } from '@/components/classes/classes-list-screen';

/**
 * Admin's Classes screen — a thin wrapper around the same shared
 * `ClassesListScreen` the Teacher portal uses, with `/(admin)/classes/...`
 * hrefs instead of `/(teacher)/classes/...`. See that component's header
 * comment for why this works institution-wide for an admin account
 * (`EnsureRole`'s `isAdmin()` bypass + `AccessGuard::taughtBatchIds()`'s
 * admin special-case), confirmed against the current backend, not assumed
 * from the previous version of this app.
 */
export default function AdminClassesScreen() {
  return (
    <ClassesListScreen
      newHref={'/(admin)/classes/new' as Href}
      recurringHref={'/(admin)/classes/recurring' as Href}
      detailHrefBuilder={(sessionId) => `/(admin)/classes/${sessionId}` as Href}
    />
  );
}
