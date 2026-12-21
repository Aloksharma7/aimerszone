import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { InsetGroup } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { AppText } from '@/components/ui/text';
import { COLORS } from '@/constants/theme';
import { useSessionStore } from '@/lib/auth/session-store';
import { usePortalMenuStore } from '@/lib/ui/menu-store';

export type PortalMenuItem = {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  /** An existing, already-working route (e.g. `/(teacher)/batches`) — never a screen built for this menu alone. */
  href: string;
};

export type PortalMenuProps = {
  /** e.g. "TEACHER PORTAL" — matches the dashboard's own `HomeAppBar` eyebrow. */
  portalLabel: string;
  items: PortalMenuItem[];
};

/**
 * Teacher/Staff/Admin's replacement for the old "menu icon jumps straight to
 * one unrelated screen" wiring. Same proven shape as the pre-rebuild app's
 * `SideDrawer`: a `BottomSheet` (not a real Drawer navigator — see
 * `menu-store.ts`) listing this portal's real destinations as `ListRow`s
 * that `router.push()` to routes other buttons on the same dashboard
 * already use, plus the same Sign out row the Student Profile tab exposes.
 *
 * Each portal dashboard mounts exactly one of these with its own `items`;
 * visibility comes from the shared `usePortalMenuStore` so the dashboard's
 * `onPressMenu` only needs to call `open()`.
 */
export function PortalMenu({ portalLabel, items }: PortalMenuProps) {
  const router = useRouter();
  const visible = usePortalMenuStore((state) => state.visible);
  const close = usePortalMenuStore((state) => state.close);
  const user = useSessionStore((state) => state.user);
  const signOut = useSessionStore((state) => state.signOut);

  function go(href: string) {
    close();
    router.push(href as never);
  }

  function handleSignOut() {
    close();
    signOut();
  }

  return (
    <BottomSheet visible={visible} onClose={close}>
      <View className="mb-4 flex-row items-center px-1">
        <Avatar uri={user?.avatarUrl} name={user?.name ?? '?'} size={40} />
        <View className="ml-3 flex-1">
          <AppText variant="body-emphasis" numberOfLines={1}>
            {user?.name ?? '—'}
          </AppText>
          <AppText variant="caption" numberOfLines={1}>
            {portalLabel}
          </AppText>
        </View>
      </View>

      <InsetGroup>
        {items.map((item) => (
          <ListRow
            key={item.href}
            title={item.label}
            leading={<Feather name={item.icon} size={20} color={COLORS.accent[600]} />}
            onPress={() => go(item.href)}
          />
        ))}
      </InsetGroup>

      <InsetGroup className="mt-4">
        <ListRow
          title="Sign out"
          leading={<Feather name="log-out" size={20} color={COLORS.danger[600]} />}
          onPress={handleSignOut}
        />
      </InsetGroup>
    </BottomSheet>
  );
}
