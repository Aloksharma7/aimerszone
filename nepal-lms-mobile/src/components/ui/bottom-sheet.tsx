import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ELEVATION_2, MOTION } from '@/constants/theme';

export type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
};

// A plain ease-out curve, not a spring — a spring's overshoot/bounce read as
// "absurd"/exaggerated motion on a real device even at fairly damped values,
// which doesn't match the calm, minimal feel the rest of the app aims for.
// This settles smoothly in one direction with no bounce at all.
const SHEET_EASING = Easing.out(Easing.cubic);

/**
 * DESIGN-SYSTEM.md §7.10 + §6.1.4 (revised — see `SHEET_EASING` above).
 * Backdrop fades 0->0.4 over `motion-fast`; content slides up over
 * `motion-sheet` with a simple ease-out, no spring/overshoot; drag-to-dismiss
 * follows the finger 1:1 with no lag, completing the dismiss with the same
 * ease-out past a 30%-of-height release threshold. Max height 90% of screen.
 */
export function BottomSheet({ visible, onClose, children }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const translateY = useSharedValue(windowHeight);
  const backdropOpacity = useSharedValue(0);
  const sheetHeight = useSharedValue(400);
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      translateY.value = withTiming(0, { duration: MOTION.sheet, easing: SHEET_EASING });
      backdropOpacity.value = withTiming(0.4, { duration: MOTION.fast });
    } else {
      translateY.value = withTiming(windowHeight, { duration: MOTION.sheet, easing: SHEET_EASING }, (finished) => {
        if (finished) runOnJS(setMounted)(false);
      });
      backdropOpacity.value = withTiming(0, { duration: MOTION.fast });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pan = Gesture.Pan()
    .onUpdate((event) => {
      if (event.translationY > 0) translateY.value = event.translationY;
    })
    .onEnd((event) => {
      const threshold = sheetHeight.value * 0.3;
      if (event.translationY > threshold) {
        translateY.value = withTiming(windowHeight, { duration: MOTION.sheet, easing: SHEET_EASING }, (finished) => {
          if (finished) runOnJS(onClose)();
        });
      } else {
        translateY.value = withTiming(0, { duration: MOTION.fast, easing: SHEET_EASING });
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdropOpacity.value }));

  if (!mounted) return null;

  return (
    <Modal transparent visible={mounted} onRequestClose={onClose} statusBarTranslucent animationType="none">
      <View className="flex-1 justify-end">
        <Animated.View style={backdropStyle} className="absolute inset-0">
          <Pressable className="flex-1 bg-black" onPress={onClose} accessibilityLabel="Dismiss" />
        </Animated.View>
        <GestureDetector gesture={pan}>
          <Animated.View
            onLayout={(event) => {
              sheetHeight.value = event.nativeEvent.layout.height;
            }}
            style={[sheetStyle, ELEVATION_2, { paddingBottom: insets.bottom + 24, maxHeight: '90%' }]}
            className="rounded-t-lg bg-surface-elevated px-5 pt-3"
          >
            <View className="mb-3 h-1 w-9 self-center rounded-full bg-border-strong" />
            {children}
          </Animated.View>
        </GestureDetector>
      </View>
    </Modal>
  );
}
