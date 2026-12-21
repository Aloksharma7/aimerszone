import '../global.css';

import {
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts as useInterFonts,
} from '@expo-google-fonts/inter';
import {
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_600SemiBold,
  useFonts as useNotoFonts,
} from '@expo-google-fonts/noto-sans-devanagari';
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts as useJakartaFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import * as Sentry from '@sentry/react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Slot, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastHost } from '@/components/ui/toast';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useSessionStore } from '@/lib/auth/session-store';
import { queryClient } from '@/lib/query-client';

SplashScreen.preventAutoHideAsync().catch(() => {});

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (sentryDsn) {
  // Only initialized when a DSN is actually configured (EAS build env) —
  // avoids noisy no-op network calls in local dev. See BUILD-LOG-PHASE1.md
  // for the remaining wizard-driven setup (source-map upload hook) this
  // foundation layer did not run interactively.
  Sentry.init({
    dsn: sentryDsn,
    tracesSampleRate: 0.2,
    enableAutoSessionTracking: true,
  });
}

function RootLayout() {
  const [interLoaded] = useInterFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold });
  const [jakartaLoaded] = useJakartaFonts({ PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold });
  const [notoLoaded] = useNotoFonts({ NotoSansDevanagari_400Regular, NotoSansDevanagari_600SemiBold });
  const fontsLoaded = interLoaded && jakartaLoaded && notoLoaded;

  const sessionStatus = useSessionStore((state) => state.status);
  const hydrate = useSessionStore((state) => state.hydrate);
  const router = useRouter();
  const { background } = useThemeColors();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Sets the ANDROID ACTIVITY WINDOW's own background — a layer entirely
  // below React Native, separate from any screen/navigator's own styling.
  // `contentStyle` on each Stack (see the portal layouts) only covers the
  // JS-rendered screen; without this, the OS window's default (white)
  // background can still show through during native transitions — a real,
  // confirmed cause of a white flash on Android back-navigation that the
  // `contentStyle` fix alone did not resolve. No-op on iOS, which doesn't
  // have this separate window-background layer. `expo-system-ui` was
  // already a project dependency but was never actually called anywhere.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(background).catch(() => {});
  }, [background]);

  // Push-notification tap handling. NOT fully wired yet (no permission
  // request / device-token registration in this foundation layer — see
  // src/lib/push/register-device.ts and BUILD-LOG-PHASE1.md) but the
  // listener is live so a next phase's payload shape (`{ href: string }`)
  // just works once notifications are actually being sent.
  //
  // Skipped entirely inside Expo Go: SDK 53 removed remote-notification
  // functionality from Expo Go on Android, and even just *importing*
  // `expo-notifications` throws there (not merely calling it) — so the
  // import itself has to be dynamic and deferred behind this check, never a
  // static top-level import. Any real build (dev client, EAS build, or the
  // App/Play Store release) is NOT Expo Go, so this still runs normally
  // everywhere push notifications actually need to work.
  useEffect(() => {
    const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
    if (isExpoGo) return undefined;

    let subscription: { remove: () => void } | undefined;
    let cancelled = false;

    import('expo-notifications').then((Notifications) => {
      if (cancelled) return;
      subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        const href = response.notification.request.content.data?.href;
        if (typeof href === 'string') {
          router.push(href as never);
        }
      });
    });

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [router]);

  const sessionReady = sessionStatus !== 'idle' && sessionStatus !== 'authenticating';

  useEffect(() => {
    if (fontsLoaded && sessionReady) {
      // DESIGN-SYSTEM.md §5.1 — cross-fades to the first real screen in
      // <=200ms once bundle+auth resolve; never held open longer than the
      // actual cold-start work, never a spinner over the mark.
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, sessionReady]);

  if (!fontsLoaded || !sessionReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* "auto" flips the status bar's own icons (clock/battery/signal) to
          light or dark content based on the OS color scheme — with no
          <StatusBar> mounted at all, Android/iOS default to dark icons
          unconditionally, which is invisible on this app's dark-mode
          screens (near-black background under dark icons). This app has no
          manual theme toggle (DESIGN-SYSTEM.md's dark mode is OS-driven
          only, `darkMode: 'media'`), so "auto" is the correct match. */}
      <StatusBar style="auto" />
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <Slot />
          <ToastHost />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// `Sentry.wrap` instruments an "app start" performance span that only ever
// finishes correctly if `Sentry.init` actually ran first — calling it
// unconditionally (regardless of whether a DSN was configured above) is
// exactly what produced the "App Start Span could not be finished" warning
// on every local dev run, where `EXPO_PUBLIC_SENTRY_DSN` is intentionally
// left blank. Only wrap when Sentry was actually initialized; a real build
// with a DSN configured still gets full instrumentation.
export default sentryDsn ? Sentry.wrap(RootLayout) : RootLayout;
