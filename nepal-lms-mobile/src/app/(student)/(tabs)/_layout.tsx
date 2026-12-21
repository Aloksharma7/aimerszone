import { Feather } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';

/**
 * DESIGN-SYSTEM.md §7.7 — height 56pt + safe-area inset, `surface` fill, 1pt
 * top border, no shadow. 4 of the allowed max-5 tabs are used here — see
 * BUILD-LOG-PHASE1.md for why Notifications/Receipts/Support are reached
 * as pushes instead of tabs (§8's own Notifications section explicitly
 * keeps it off the tab bar; this shell follows that more detailed, more
 * consistent section over the doc's summary line, which lists it as a 5th
 * tab — flagged as an interpretation call for the next agents to confirm).
 */
export default function StudentTabsLayout() {
  const insets = useSafeAreaInsets();
  const { textMuted, surface, border, background } = useThemeColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Without this, switching tabs briefly shows React Navigation's
        // default white scene background before the real content paints —
        // the same white-flash issue fixed on every portal's Stack navigator.
        sceneStyle: { backgroundColor: background },
        tabBarActiveTintColor: COLORS.accent[600],
        tabBarInactiveTintColor: textMuted,
        tabBarStyle: {
          // §7.7 specs "height 56pt + safe-area inset" — a custom `height`
          // here opts the tab bar out of React Navigation's own automatic
          // bottom-inset padding, so both the height and padding must add
          // the inset back by hand or the bar clips short against the home
          // indicator on notched devices.
          height: 56 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 6,
          backgroundColor: surface,
          borderTopWidth: 1,
          borderTopColor: border,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Feather name="home" size={size ?? 22} color={color} /> }}
      />
      <Tabs.Screen
        name="courses/index"
        options={{ title: 'Courses', tabBarIcon: ({ color, size }) => <Feather name="book-open" size={size ?? 22} color={color} /> }}
      />
      <Tabs.Screen
        name="payments/index"
        options={{ title: 'Payments', tabBarIcon: ({ color, size }) => <Feather name="credit-card" size={size ?? 22} color={color} /> }}
      />
      <Tabs.Screen
        name="profile/index"
        options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Feather name="user" size={size ?? 22} color={color} /> }}
      />
    </Tabs>
  );
}
