import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { colors, durations } from './theme';

const BLOB = require('../../assets/orb/blob.png');
const GLASS = require('../../assets/orb/glass.png');

/**
 * Dark glass orb with the multicolor "waveform" inside: four large tinted soft blobs, screen-blended so
 * they mix like light, orbiting on one shared clock (integer speeds, so the loop is seamless) and swelling
 * with the voice level. A pre-rendered glass shell (rim light, specular, caustic) sits on top.
 * Clock: 12 s loop while listening, slow 36 s drift at rest, stopped when hidden or with reduced motion.
 */
const BLOBS = [
  // Two rigid pairs (pink/orange at 1x, purple/blue at 2x), a quarter turn apart: the hues stay spread
  // for most of the loop and only drift past each other briefly.
  { color: colors.pink, k: 1, offset: 0 },
  { color: colors.orange, k: 1, offset: 0.25 },
  { color: colors.purple, k: 2, offset: 0.5 },
  { color: colors.blueGlow, k: 2, offset: 0.75 },
];
const REST_LOOP_MS = 36000;

function OrbBlob(props: {
  t: SharedValue<number>;
  level: SharedValue<number>;
  active: SharedValue<number>;
  size: number;
  color: string;
  k: number;
  offset: number;
}) {
  const { t, level, active, size, color, k, offset } = props;
  const style = useAnimatedStyle(() => {
    const a = 2 * Math.PI * (k * t.get() + offset);
    const r = size * 0.23;
    return {
      opacity: 0.6 + 0.3 * active.get(),
      transform: [
        { translateX: r * Math.cos(a) },
        { translateY: r * 0.8 * Math.sin(a) },
        { scale: 0.85 + 0.35 * level.get() },
      ],
    };
  });
  const d = size * 0.82;
  return (
    <Animated.View style={[{ position: 'absolute', width: d, height: d, left: (size - d) / 2, top: (size - d) / 2, mixBlendMode: 'screen' }, style]}>
      <Image source={BLOB} style={{ width: d, height: d, tintColor: color }} />
    </Animated.View>
  );
}

export function Orb({
  size,
  level,
  mode,
  reducedMotion,
}: {
  size: number;
  level: SharedValue<number>;
  mode: 'rest' | 'listening' | 'hidden';
  reducedMotion: boolean;
}) {
  const t = useSharedValue(0);
  const active = useSharedValue(mode === 'listening' ? 1 : 0);
  const loopMs = useSharedValue<number>(durations.orbLoop);
  const clock = useFrameCallback((frame) => {
    'worklet';
    const dt = frame.timeSincePreviousFrame ?? 16;
    t.set((t.get() + dt / loopMs.get()) % 1);
  }, false);

  useEffect(() => {
    loopMs.set(mode === 'listening' ? durations.orbLoop : REST_LOOP_MS);
    clock.setActive(mode !== 'hidden' && !reducedMotion);
    active.set(withTiming(mode === 'listening' ? 1 : 0, { duration: 300 }));
  }, [mode, reducedMotion, clock, active, loopMs]);

  const breathe = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.05 * level.get() }] }));
  const halo = useAnimatedStyle(() => ({ opacity: (0.2 + 0.35 * level.get()) * (0.4 + 0.6 * active.get()) }));
  const H = size * 2.2;

  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Animated.Image
        source={BLOB}
        style={[{ position: 'absolute', width: H, height: H, left: (size - H) / 2, top: (size - H) / 2, tintColor: colors.purple }, halo]}
      />
      <Animated.View style={[styles.sphere, { width: size, height: size, borderRadius: size / 2 }, breathe]}>
        {BLOBS.map((b) => (
          <OrbBlob key={b.color} t={t} level={level} active={active} size={size} {...b} />
        ))}
      </Animated.View>
      {/* The glass shell sits outside the clipped, blend-isolated group so blending can't touch it. */}
      <Animated.Image source={GLASS} style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size }, breathe]} />
    </View>
  );
}

const styles = StyleSheet.create({
  sphere: { overflow: 'hidden', backgroundColor: '#0B0B10', isolation: 'isolate' },
});
