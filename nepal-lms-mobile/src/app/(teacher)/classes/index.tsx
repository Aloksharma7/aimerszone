import type { Href } from 'expo-router';

import { ClassesListScreen } from '@/components/classes/classes-list-screen';

/** Thin portal wrapper around the shared, portal-agnostic `ClassesListScreen` — see that component's header comment. */
export default function TeacherClassesScreen() {
  return (
    <ClassesListScreen
      newHref={'/(teacher)/classes/new' as Href}
      recurringHref={'/(teacher)/classes/recurring' as Href}
      detailHrefBuilder={(sessionId) => `/(teacher)/classes/${sessionId}` as Href}
    />
  );
}
