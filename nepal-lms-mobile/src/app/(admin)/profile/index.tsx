import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { InsetGroup } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { AppText } from '@/components/ui/text';
import { useSessionStore } from '@/lib/auth/session-store';

/**
 * Profile & Security (Admin portal) — mirrors `(teacher)/profile/index.tsx`
 * exactly: identity block, the same four portal-agnostic sub-screens
 * (`src/components/account/*-screen.tsx`), and Sign out. Included alongside
 * Dashboard/Users/Categories purely so this build's header icons have
 * somewhere real to send an administrator — Profile itself isn't a new
 * surface, just this portal's own thin re-export of shared screens.
 */
export default function AdminProfileScreen() {
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const signOut = useSessionStore((state) => state.signOut);

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ paddingBottom: 48 }}>
      <View className="items-center px-5 pb-6 pt-16">
        <Avatar uri={user?.avatarUrl} name={user?.name ?? '?'} size={96} />
        <AppText variant="heading-lg" className="mt-4">
          {user?.name ?? '—'}
        </AppText>
        <AppText variant="caption" className="mt-1">
          {user?.email ?? user?.mobile ?? ''}
        </AppText>
      </View>

      <View className="px-5" style={{ gap: 16 }}>
        <InsetGroup>
          <ListRow title="Edit profile" onPress={() => router.push('/(admin)/profile/edit' as never)} />
          <ListRow title="Change password" onPress={() => router.push('/(admin)/profile/change-password' as never)} />
          <ListRow
            title="Two-factor authentication"
            trailing={<AppText variant="caption">Off</AppText>}
            onPress={() => router.push('/(admin)/profile/two-factor' as never)}
          />
          <ListRow title="Active sessions" onPress={() => router.push('/(admin)/profile/sessions' as never)} />
        </InsetGroup>

        <InsetGroup>
          <ListRow title="About" trailing={<AppText variant="caption">v1.0.0</AppText>} />
        </InsetGroup>

        <Button label="Sign out" variant="destructive-outline" onPress={signOut} className="mt-4" />
      </View>
    </ScrollView>
  );
}
