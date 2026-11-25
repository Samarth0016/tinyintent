import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SUGGESTIONS } from '../assistant/suggestions';
import { useEngine } from '../engine/EngineProvider';
import { timingLine } from '../engine/timing';
import { MODELS } from '../models';
import { colors, radii, type } from '../ui/theme';
import { useVoice } from '../voice/VoiceProvider';

/** Research tooling from the original single screen: model/threads/grammar, quick parse, eval, bench, log. */

const THREADS = [2, 4, 6, 8];
const LOCALES: { label: string; value: string | null }[] = [
  { label: 'Auto', value: null },
  { label: 'en-IN', value: 'en-IN' },
  { label: 'en-US', value: 'en-US' },
];

function Chip({ label, active, onPress, disabled }: { label: string; active?: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      style={[styles.chip, active && styles.chipActive, disabled && styles.dim]}
    >
      <Text style={[type.label, { color: active ? colors.bg : colors.text2 }]}>{label}</Text>
    </Pressable>
  );
}

function Button({ label, onPress, disabled, kind = 'primary' }: { label: string; onPress: () => void; disabled?: boolean; kind?: 'primary' | 'ghost' }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[styles.button, kind === 'ghost' && styles.buttonGhost, disabled && styles.dim]}
    >
      <Text style={[type.label, { color: kind === 'ghost' ? colors.text : colors.bg }]}>{label}</Text>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function Developer() {
  const e = useEngine();
  const voice = useVoice();
  const insets = useSafeAreaInsets();
  const [command, setCommand] = useState(SUGGESTIONS[0].text);
  const { settings, request } = e;
  const busy = !!e.busy;
  const missing = e.installed.size > 0 && !e.installed.has(settings.model.file);
  const r = request?.result ?? null;

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 48 }]} keyboardShouldPersistTaps="handled">
      <StatusBar style="light" />
      <Section title="Model">
        <View style={styles.row}>
          {MODELS.map((m) => (
            <Chip
              key={m.id}
              label={`${m.label}${e.installed.size && !e.installed.has(m.file) ? ' (missing)' : ''}`}
              active={m.id === settings.model.id}
              onPress={() => e.updateSettings({ model: m })}
              disabled={busy}
            />
          ))}
        </View>
        <Text style={[type.caption, styles.gap]}>Threads</Text>
        <View style={styles.row}>
          {THREADS.map((t) => (
            <Chip key={t} label={String(t)} active={t === settings.threads} onPress={() => e.updateSettings({ threads: t })} disabled={busy} />
          ))}
        </View>
        <View style={styles.switchRow}>
          <Text style={type.body}>Constrained JSON (grammar)</Text>
          <Switch
            value={settings.constrained}
            onValueChange={(v) => e.updateSettings({ constrained: v })}
            trackColor={{ true: colors.purple, false: colors.hairline }}
            thumbColor={colors.text}
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={type.body}>Execute action</Text>
          <Switch
            value={settings.execute}
            onValueChange={(v) => e.updateSettings({ execute: v })}
            trackColor={{ true: colors.purple, false: colors.hairline }}
            thumbColor={colors.text}
          />
        </View>
        <Text style={[type.caption, styles.gap]}>Model: {e.model.state}{e.model.message ? ` · ${e.model.message}` : ''}</Text>
      </Section>

      <Section title="Speech">
        <View style={styles.row}>
          {LOCALES.map((l) => (
            <Chip key={l.label} label={l.label} active={settings.localeOverride === l.value} onPress={() => e.updateSettings({ localeOverride: l.value })} />
          ))}
        </View>
        <Text style={[type.caption, styles.gap]}>
          Voice: {voice.status} · {voice.locale ?? 'no language yet'} · on-device only
        </Text>
      </Section>

      <Section title="Quick parse">
        <TextInput
          style={styles.input}
          value={command}
          onChangeText={setCommand}
          placeholder="Type a command..."
          placeholderTextColor={colors.text3}
          onSubmitEditing={() => e.parseNow(command)}
          returnKeyType="go"
          cursorColor={colors.purple}
        />
        <Button
          label={e.busy === 'parse' ? 'Thinking...' : settings.execute ? 'Run' : 'Parse (dry run)'}
          onPress={() => e.parseNow(command)}
          disabled={busy || missing || !command.trim()}
        />
        <View style={[styles.row, styles.gap]}>
          {SUGGESTIONS.map((s) => (
            <Chip key={s.text} label={s.text} onPress={() => setCommand(s.text)} disabled={busy} />
          ))}
        </View>
        {!!e.status && (
          <View style={[styles.statusRow, styles.gap]}>
            {busy && <ActivityIndicator size="small" color={colors.text2} />}
            <Text style={type.caption}>{e.status}</Text>
          </View>
        )}
        {request && (
          <View style={[styles.card, { borderColor: request.phase === 'error' || (r && !r.parsed) ? colors.danger : request.phase === 'done' ? colors.ok : colors.hairline }]}>
            <Text style={type.caption}>“{request.text}” · {request.source}</Text>
            {r && <Text style={[type.mono, styles.gap]}>{r.parsed ? JSON.stringify(r.parsed, null, 2) : r.text}</Text>}
            {r && !r.parsed && <Text style={[type.caption, { color: colors.danger }]}>{r.errors.join('; ')}</Text>}
            {r && <Text style={[type.caption, styles.gap]}>{timingLine(r)}</Text>}
            {request.action && (
              <Text style={[type.label, styles.gap, { color: request.action.ok ? colors.ok : colors.danger }]}>
                {request.action.ok ? 'Done: ' : 'Failed: '}
                {request.action.message}
              </Text>
            )}
            {request.error && <Text style={[type.label, styles.gap, { color: colors.danger }]}>{request.error}</Text>}
            {request.phase === 'thinking' && <Text style={[type.caption, styles.gap]}>Thinking...</Text>}
          </View>
        )}
      </Section>

      <Section title="Evaluation">
        <View style={styles.row}>
          <Button kind="ghost" label="Eval this model" onPress={() => e.evalModels([{ m: settings.model, c: settings.constrained }], settings.threads)} disabled={busy || missing} />
          <Button kind="ghost" label="Eval all (3 x 2)" onPress={() => e.evalModels(MODELS.flatMap((m) => [{ m, c: true }, { m, c: false }]), settings.threads)} disabled={busy} />
          <Button kind="ghost" label="Bench threads" onPress={() => e.benchThreads(settings.model, THREADS)} disabled={busy || missing} />
          {e.busy === 'eval' && <Button kind="ghost" label="Stop" onPress={e.stopEval} />}
        </View>
        {!!e.progress && <Text style={[type.mono, styles.gap, { color: colors.text2 }]}>{e.progress}</Text>}
        {e.summaries.map((s) => (
          <View key={s.file} style={styles.card}>
            <Text style={type.title}>
              {s.model} - {s.mode} - {s.threads}t (n={s.n})
            </Text>
            <Text style={[type.mono, styles.gap]}>
              JSON {s.jsonParseRate}% | schema {s.schemaValidRate}% | intent {s.intentAccuracy}%{'\n'}
              p50 {s.latencyP50} ms | p95 {s.latencyP95} ms | gen {s.genTokPerSec} tok/s
            </Text>
          </View>
        ))}
      </Section>

      <Section title="Log">
        {e.log.length === 0 && <Text style={type.caption}>Commands you run appear here.</Text>}
        {e.log.map((l) => (
          <View key={l.id} style={styles.logRow}>
            <View style={[styles.dot, { backgroundColor: l.ok ? colors.ok : colors.danger }]} />
            <View style={{ flex: 1 }}>
              <Text style={type.body} numberOfLines={2}>
                {l.text}
              </Text>
              <Text style={type.caption}>
                {l.intent ?? 'no intent'} · {l.source}
                {l.latencyMs != null ? ` · ${l.latencyMs} ms` : ''}
              </Text>
            </View>
          </View>
        ))}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16 },
  section: { marginBottom: 28 },
  sectionTitle: { ...type.title, marginBottom: 10 },
  gap: { marginTop: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, marginTop: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radii.chip,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.text, borderColor: colors.text },
  input: {
    ...type.body,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.field,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: colors.text,
  },
  buttonGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.rim },
  dim: { opacity: 0.4 },
  card: { borderWidth: 1, borderColor: colors.hairline, borderRadius: 16, padding: 14, marginTop: 12, backgroundColor: colors.card },
  logRow: { flexDirection: 'row', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
});
