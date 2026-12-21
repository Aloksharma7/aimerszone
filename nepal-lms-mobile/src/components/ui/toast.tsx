import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeInDown,
  FadeOutDown,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS, ELEVATION_2, MOTION, TOAST_DURATION_MS } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';

import { AppText } from './text';

export type ToastTone = 'success' | 'danger' | 'info';
export type BannerTone = 'warning' | 'danger' | 'info' | 'success';

type ToastState = { id: number; message: string; tone: ToastTone } | null;

type Listener = (state: ToastState) => void;
let listener: Listener | null = null;
let nextId = 0;

const TONE_ICON: Record<BannerTone, keyof typeof Feather.glyphMap> = {
  success: 'check-circle',
  danger: 'alert-circle',
  info: 'info',
  warning: 'alert-triangle',
};

const TONE_COLOR: Record<BannerTone, string> = {
  success: COLORS.success[500],
  danger: COLORS.danger[500],
  info: COLORS.info[500],
  warning: COLORS.warning[600],
};

// Static class lookup — Tailwind/NativeWind scans className strings at
// build time, so a template-literal `bg-${tone}-50` would silently produce
// no style. Never interpolate a color step into a className; always map
// through a table like this one.
// §2.4's dark-mode pill rule ("swap -100 for a 12%-opacity -500 fill over
// `surface`") applies equally to a banner's pale `-50` fill — left
// unswapped, it stays a bright pastel patch sitting on a near-black screen
// in dark mode. Mirrors the pattern `StatusPill` already uses.
const BANNER_FILL_CLASS: Record<BannerTone, string> = {
  success: 'bg-success-50 dark:bg-success-500/[0.12]',
  danger: 'bg-danger-50 dark:bg-danger-500/[0.12]',
  info: 'bg-info-50 dark:bg-info-500/[0.12]',
  warning: 'bg-warning-50 dark:bg-warning-500/[0.12]',
};

/**
 * DESIGN-SYSTEM.md §7.13 — imperative toast API, callable from anywhere
 * (a mutation's `onSuccess`, a caught error). Max one on screen — a second
 * call replaces the first instantly, never stacks. Mount `<ToastHost />`
 * once, at the root layout.
 */
export function showToast(message: string, tone: ToastTone = 'info') {
  nextId += 1;
  listener?.({ id: nextId, message, tone });
}

// DESIGN-SYSTEM.md §7.13 — "swipe-to-dismiss enabled." A horizontal drag
// past this many px dismisses the toast early instead of waiting out
// TOAST_DURATION_MS; a shorter drag springs back to center.
const SWIPE_DISMISS_THRESHOLD = 80;

function ToastCard({ toast, onDismiss }: { toast: NonNullable<ToastState>; onDismiss: () => void }) {
  const translateX = useSharedValue(0);
  const cardOpacity = useSharedValue(1);

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((event) => {
      translateX.value = event.translationX;
    })
    .onEnd((event) => {
      if (Math.abs(event.translationX) > SWIPE_DISMISS_THRESHOLD) {
        const direction = event.translationX > 0 ? 1 : -1;
        translateX.value = withTiming(direction * 400, { duration: MOTION.fast });
        cardOpacity.value = withTiming(0, { duration: MOTION.fast }, (finished) => {
          if (finished) runOnJS(onDismiss)();
        });
      } else {
        translateX.value = withTiming(0, { duration: MOTION.fast });
      }
    });

  const gestureStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    opacity: cardOpacity.value,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View entering={FadeInDown} exiting={FadeOutDown} style={[gestureStyle, ELEVATION_2]}>
        <View className="flex-row items-center rounded-md bg-surface-elevated px-4 py-3">
          <Feather name={TONE_ICON[toast.tone]} size={14} color={TONE_COLOR[toast.tone]} />
          <AppText variant="body" className="ml-2 flex-1">
            {toast.message}
          </AppText>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState>(null);

  useEffect(() => {
    listener = setToast;
    return () => {
      listener = null;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const currentId = toast.id;
    const timer = setTimeout(() => {
      setToast((current) => (current?.id === currentId ? null : current));
    }, TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 76 }}
    >
      <ToastCard key={toast.id} toast={toast} onDismiss={() => setToast(null)} />
    </View>
  );
}

export type BannerProps = {
  message: string;
  tone: BannerTone;
  onPress?: () => void;
  className?: string;
};

/** DESIGN-SYSTEM.md §7.13 — persistent, inline, no shadow. Stays until its underlying condition resolves. */
export function Banner({ message, tone, onPress, className = '' }: BannerProps) {
  const { textMuted } = useThemeColors();
  const content = (
    <View className={`flex-row items-center rounded-md px-4 py-3 ${BANNER_FILL_CLASS[tone]} ${className}`}>
      <Feather name={TONE_ICON[tone]} size={16} color={TONE_COLOR[tone]} />
      <AppText variant="body" className="ml-2 flex-1">
        {message}
      </AppText>
      {onPress ? <Feather name="chevron-right" size={16} color={textMuted} /> : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {content}
    </Pressable>
  );
}
