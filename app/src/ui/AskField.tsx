import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { SUGGESTIONS } from '../assistant/suggestions';
import { Glyph, GlyphTile } from './Glyph';
import { haptic } from './haptics';
import { Orb } from './Orb';
import { colors, radii, springs, type } from './theme';

const CURSOR = [colors.pink, colors.orange, colors.purple, colors.blue];

/** "Search or Ask": a floating field that drops out of the island, with suggested commands below. */
export function AskField({
  top,
  level,
  reducedMotion,
  onSubmit,
  onMic,
}: {
  top: number;
  level: SharedValue<number>;
  reducedMotion: boolean;
  onSubmit(text: string): void;
  onMic(): void;
}) {
  const [text, setText] = useState('');
  const [cursor, setCursor] = useState(0);
  const p = useSharedValue(0);

  useEffect(() => {
    p.set(reducedMotion ? withTiming(1, { duration: 180 }) : withSpring(1, springs.drop));
    const id = setInterval(() => setCursor((c) => (c + 1) % CURSOR.length), 600);
    return () => clearInterval(id);
  }, [p, reducedMotion]);

  const drop = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: reducedMotion ? [] : [{ translateY: (1 - p.get()) * -24 }, { scale: 0.92 + 0.08 * p.get() }],
  }));

  const submit = (t: string) => {
    const v = t.trim();
    if (v) onSubmit(v);
  };

  return (
    <View style={[styles.wrap, { top }]}>
      <Animated.View style={[styles.field, drop]}>
        <View style={styles.leading}>
          <Orb size={22} level={level} mode="rest" reducedMotion />
        </View>
        <TextInput
          style={[type.body, styles.input]}
          value={text}
          onChangeText={setText}
          autoFocus
          placeholder="Search or Ask"
          placeholderTextColor={colors.text2}
          returnKeyType="go"
          onSubmitEditing={() => submit(text)}
          cursorColor={CURSOR[cursor]}
          selectionColor={colors.purple}
          accessibilityLabel="Search or ask"
        />
        <Pressable onPress={onMic} hitSlop={4} accessibilityRole="button" accessibilityLabel="Speak instead" style={styles.mic}>
          <Glyph name="mic" size={20} color={colors.text} />
        </Pressable>
      </Animated.View>

      <Text style={[type.caption, styles.try]}>Try</Text>
      {SUGGESTIONS.map((s, i) => (
        <Animated.View key={s.text} entering={reducedMotion ? undefined : FadeInDown.delay(80 + i * 40).duration(220)}>
          <Pressable
            onPress={() => {
              haptic('select');
              onSubmit(s.text);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <GlyphTile name={s.glyph} tone={s.tone} size={28} />
            <Text style={[type.body, styles.rowText]} numberOfLines={1}>
              {s.text}
            </Text>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12 },
  field: {
    height: 52,
    borderRadius: radii.field,
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
    gap: 10,
  },
  leading: { width: 22, height: 22 },
  input: { flex: 1, height: 52, paddingVertical: 0 },
  mic: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  try: { marginTop: 22, marginBottom: 4, marginLeft: 12, color: colors.text2 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, borderRadius: 14 },
  rowPressed: { backgroundColor: 'rgba(255,255,255,0.06)', transform: [{ scale: 0.98 }] },
  rowText: { flex: 1, color: colors.text },
});
