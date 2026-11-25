import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useEngine } from '../engine/EngineProvider';
import { colors, type } from './theme';

/** "Offline · Qwen3 0.6B" - the model's state, and the low-key door to the Developer screen. */
export function StatusChip({ onPress }: { onPress(): void }) {
  const { model, settings } = useEngine();
  const label = settings.model.label;
  const [dot, text] =
    model.state === 'ready' || model.state === 'idle'
      ? [model.state === 'ready' ? colors.ok : colors.text3, `Offline · ${label}`]
      : model.state === 'loading'
        ? [colors.orange, `Loading ${label}…`]
        : model.state === 'missing'
          ? [colors.danger, 'Model not installed']
          : [colors.danger, 'Model failed to load'];
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${text}. Developer settings`}
      style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
    >
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={type.caption} maxFontSizeMultiplier={1.3}>
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
