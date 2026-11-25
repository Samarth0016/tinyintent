import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { IslandFrame } from '../assistant/island';
import { colors, durations, springs, type } from './theme';

export const THINKING_WIDTH = 188;

/**
 * The black pill around the camera cutout. Active: thin pink/blue glow. Thinking: widens and shows a
 * spinner + "Thinking". The width animates on a childless, absolutely positioned layer (no re-layout of
 * anything else); the content is a separate layer that only fades.
 */
export function Island({
  frame,
  state,
  reducedMotion,
}: {
  frame: IslandFrame;
  state: 'hidden' | 'active' | 'thinking';
  reducedMotion: boolean;
}) {
  const wide = Math.max(frame.width, THINKING_WIDTH);
  const cx = frame.x + frame.width / 2;
  const w = useSharedValue(frame.width);
  const vis = useSharedValue(0);
  const think = useSharedValue(0);
  const spin = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    const target = state === 'thinking' ? wide : frame.width;
    w.set(reducedMotion ? target : withSpring(target, springs.settle));
    vis.set(withTiming(state === 'hidden' ? 0 : 1, { duration: durations.fade }));
    think.set(withTiming(state === 'thinking' ? 1 : 0, { duration: durations.fade }));
    if (state === 'thinking' && !reducedMotion) {
      spin.set(0);
      spin.set(withRepeat(withTiming(1, { duration: durations.spinner, easing: Easing.linear }), -1, false));
      pulse.set(0.5);
      pulse.set(withRepeat(withTiming(1, { duration: durations.labelPulse / 2 }), -1, true));
    } else {
      cancelAnimation(spin);
      cancelAnimation(pulse);
      pulse.set(1);
    }
  }, [state, wide, frame.width, reducedMotion, w, vis, think, spin, pulse]);

  const pill = useAnimatedStyle(() => ({
    width: w.get(),
    left: cx - w.get() / 2,
    opacity: vis.get(),
    transform: [{ scale: 0.9 + 0.1 * vis.get() }],
  }));
  const content = useAnimatedStyle(() => ({ opacity: think.get() }));
  const spinner = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get() * 360}deg` }] }));
  const label = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.pill,
          { top: frame.y, height: frame.height, borderRadius: frame.height / 2 },
          pill,
        ]}
      />
      <Animated.View
        accessible={state === 'thinking'}
        accessibilityLabel="Thinking"
        accessibilityLiveRegion="polite"
        style={[styles.content, { left: cx - wide / 2, width: wide, top: frame.y, height: frame.height }, content]}
      >
        <Animated.View style={[styles.spinner, spinner]}>
          <View style={[styles.dot, { backgroundColor: colors.pink, top: 0, left: 4 }]} />
          <View style={[styles.dot, { backgroundColor: colors.purple, top: 8, left: 0 }]} />
          <View style={[styles.dot, { backgroundColor: colors.blue, top: 8, left: 8 }]} />
        </Animated.View>
        <Animated.Text maxFontSizeMultiplier={1} style={[type.label, styles.label, label]}>
          Thinking
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    backgroundColor: colors.island,
    boxShadow: '-6px 0 16px 0 rgba(242,123,176,0.45), 6px 0 16px 0 rgba(91,116,245,0.45)',
  },
  content: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  spinner: { width: 14, height: 14 },
  dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3 },
  label: { color: colors.text },
});
