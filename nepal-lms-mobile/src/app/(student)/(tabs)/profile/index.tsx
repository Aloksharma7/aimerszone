import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { InsetGroup } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { AppText } from '@/components/ui/text';
import { useSessionStore } from '@/lib/auth/session-store';

/**
 * Profile & Security (Profile tab) — DESIGN-SYSTEM.md §8.7. The identity
 * block and Sign out button are real (read straight from the session
 * store, and `signOut()` is the fully-wired fix for API-CONTRACT.md's
 * "Known gap #1" — it now revokes the token server-side, not just local
 * state). The sub-screens are placeholders — see BUILD-LOG-PHASE1.md.
 */
export default function ProfileScreen() {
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
          <ListRow title="Edit profile" onPress={() => router.push('/(student)/profile/edit')} />
          <ListRow title="Change password" onPress={() => router.push('/(student)/profile/change-password')} />
          <ListRow title="Two-factor authentication" trailing={<AppText variant="caption">Off</AppText>} onPress={() => router.push('/(student)/profile/two-factor')} />
          <ListRow title="Active sessions" onPress={() => router.push('/(student)/profile/sessions')} />
        </InsetGroup>

        <InsetGroup>
          <ListRow title="Support" onPress={() => router.push('/(student)/support')} />
          <ListRow title="About" trailing={<AppText variant="caption">v1.0.0</AppText>} />
        </InsetGroup>

        <Button label="Sign out" variant="destructive-outline" onPress={signOut} className="mt-4" />
      </View>
    </ScrollView>
  );
}
