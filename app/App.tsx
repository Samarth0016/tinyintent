import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { execute, type ActionResult } from './src/actions';
import { runEval, type EvalSummary } from './src/eval';
import { DECODE_MODES, bench, loadModel, parseCommand, type DecodeMode, type ParseResult } from './src/llm';
import { DEFAULT_MODEL, MODELS, installedModels, type ModelInfo } from './src/models';

const THREADS = [2, 4, 6, 8];
const EXAMPLES = [
  'set a timer for 2 minutes',
  'turn on the flashlight',
  'play lofi beats on youtube',
  'text mom I am running late',
  'remind me tomorrow at 9am to call the bank',
  'what is love',
];

function Chip({ label, active, onPress, disabled }: { label: string; active?: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.chip, active && styles.chipActive, disabled && styles.dim]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Button({ label, onPress, disabled, kind = 'primary' }: { label: string; onPress: () => void; disabled?: boolean; kind?: 'primary' | 'ghost' }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.button, kind === 'ghost' && styles.buttonGhost, disabled && styles.dim]}>
      <Text style={[styles.buttonText, kind === 'ghost' && styles.buttonGhostText]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const dark = useColorScheme() === 'dark';
  const [model, setModel] = useState<ModelInfo>(DEFAULT_MODEL);
  const [threads, setThreads] = useState(6);
  const [mode, setMode] = useState<DecodeMode>('auto');
  const [executeActions, setExecuteActions] = useState(true);
  const [installed, setInstalled] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [command, setCommand] = useState(EXAMPLES[0]);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [action, setAction] = useState<ActionResult | null>(null);
  const [summaries, setSummaries] = useState<EvalSummary[]>([]);
  const [progress, setProgress] = useState('');
  const stopRef = useRef(false);

  useEffect(() => {
    try {
      setInstalled(installedModels());
    } catch (e) {
      setStatus(String(e));
    }
  }, []);

  const guard = useCallback(async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setStatus(`Error: ${msg}`);
      console.log(`[tinyintent] error ${msg}`);
    } finally {
      setBusy(null);
    }
  }, []);

  const ensureModel = useCallback(async (m: ModelInfo, t: number) => {
    setStatus(`Loading ${m.label} (${t} threads)...`);
    const ms = await loadModel(m, t);
    setStatus(`${m.label} ready${ms ? ` - loaded in ${(ms / 1000).toFixed(1)}s` : ''}`);
  }, []);

  const run = useCallback(
    (text: string, opts: { m: ModelInfo; t: number; c: DecodeMode; exec: boolean }) =>
      guard('parse', async () => {
        setAction(null);
        await ensureModel(opts.m, opts.t);
        const r = await parseCommand(text, opts.c);
        setResult(r);
        console.log(`[tinyintent] parse ${JSON.stringify({ input: text, model: opts.m.id, mode: opts.c, text: r.text, valid: !r.errors.length, retried: r.retried, firstText: r.firstText, latencyMs: r.latencyMs, timings: r.timings })}`);
        if (opts.exec && r.parsed) {
          const a = await execute(r.parsed);
          setAction(a);
          console.log(`[tinyintent] action ${JSON.stringify(a)}`);
        }
      }),
    [guard, ensureModel],
  );

  const evalRuns = useCallback(
    (runs: { m: ModelInfo; c: DecodeMode }[], t: number) =>
      guard('eval', async () => {
        stopRef.current = false;
        await activateKeepAwakeAsync();
        try {
          for (const r of runs) {
            if (stopRef.current) break;
            setStatus(`Eval ${r.m.label} - ${r.c} - ${t} threads`);
            const s = await runEval(r.m, r.c, t, (done, total, last) =>
              setProgress(`${done}/${total}  last ${last?.latencyMs ?? 0} ms`), () => stopRef.current);
            setSummaries((prev) => [s, ...prev]);
            console.log(`[tinyintent] eval ${JSON.stringify(s)}`);
          }
          setStatus('Eval finished');
          console.log('[tinyintent] eval-done');
        } finally {
          deactivateKeepAwake();
        }
      }),
    [guard],
  );

  const runBench = useCallback(
    (m: ModelInfo, ts: number[]) =>
      guard('bench', async () => {
        await activateKeepAwakeAsync();
        try {
          for (const t of ts) {
            await ensureModel(m, t);
            setStatus(`Benchmarking ${m.label} @ ${t} threads...`);
            const b = await bench();
            console.log(`[tinyintent] bench-raw ${JSON.stringify(b)}`);
            const line = `${m.id} t=${t}: prompt ${Number(b.speedPp).toFixed(1)} tok/s, gen ${Number(b.speedTg).toFixed(1)} tok/s`;
            setProgress((p) => `${line}\n${p}`);
            console.log(`[tinyintent] bench ${JSON.stringify({ model: m.id, threads: t, pp: b.speedPp, tg: b.speedTg })}`);
          }
          setStatus('Bench finished');
          console.log('[tinyintent] bench-done');
        } finally {
          deactivateKeepAwake();
        }
      }),
    [guard, ensureModel],
  );

  // Deep links for driving the app from the PC, e.g.
  //   adb shell am start -a android.intent.action.VIEW -d "tinyintent://parse?text=torch%20on&model=qwen3-0.6b&exec=1"
  //   adb shell am start -a android.intent.action.VIEW -d "tinyintent://eval?models=all&threads=4"
  //   adb shell am start -a android.intent.action.VIEW -d "tinyintent://bench?model=qwen3-0.6b&threads=2,4,6,8"
  useEffect(() => {
    const handle = (url: string | null) => {
      if (!url) return;
      const u = new URL(url);
      const q = (k: string) => u.searchParams.get(k);
      const pick = (id: string | null) => MODELS.find((x) => x.id === id) ?? DEFAULT_MODEL;
      const t = Number(q('threads')) || 6;
      // mode: auto | free | constrained, or a comma list for eval (default eval: free,constrained)
      const modes = (q('mode') ?? '').split(',').filter((x): x is DecodeMode => DECODE_MODES.includes(x as DecodeMode));
      if (u.host === 'parse') run(q('text') ?? '', { m: pick(q('model')), t, c: modes[0] ?? 'auto', exec: q('exec') === '1' });
      if (u.host === 'eval') {
        const ms = q('models') === 'all' || !q('models') ? MODELS : MODELS.filter((x) => q('models')!.split(',').includes(x.id));
        const evalModes: DecodeMode[] = modes.length ? modes : ['free', 'constrained'];
        evalRuns(ms.flatMap((m) => evalModes.map((c) => ({ m, c }))), t);
      }
      if (u.host === 'bench') runBench(pick(q('model')), (q('threads') ?? '2,4,6,8').split(',').map(Number));
    };
    Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, [run, evalRuns, runBench]);

  const c = dark ? darkColors : lightColors;
  const missing = installed.size > 0 && !installed.has(model.file);

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: c.fg }]}>TinyIntent</Text>
        <Text style={[styles.subtitle, { color: c.muted }]}>Offline command to JSON to action</Text>

        <Text style={[styles.label, { color: c.muted }]}>Model</Text>
        <View style={styles.row}>
          {MODELS.map((m) => (
            <Chip key={m.id} label={`${m.label}${installed.has(m.file) ? '' : ' (missing)'}`} active={m.id === model.id} onPress={() => setModel(m)} disabled={!!busy} />
          ))}
        </View>
        <Text style={[styles.label, { color: c.muted }]}>Threads</Text>
        <View style={styles.row}>
          {THREADS.map((t) => (
            <Chip key={t} label={String(t)} active={t === threads} onPress={() => setThreads(t)} disabled={!!busy} />
          ))}
        </View>
        <Text style={[styles.label, { color: c.muted }]}>Decoding (auto = free, grammar retry if invalid)</Text>
        <View style={styles.row}>
          {DECODE_MODES.map((d) => (
            <Chip key={d} label={d} active={d === mode} onPress={() => setMode(d)} disabled={!!busy} />
          ))}
        </View>
        <View style={styles.switchRow}>
          <Text style={{ color: c.fg }}>Execute action</Text>
          <Switch value={executeActions} onValueChange={setExecuteActions} />
        </View>

        <TextInput
          style={[styles.input, { color: c.fg, borderColor: c.border, backgroundColor: c.card }]}
          value={command}
          onChangeText={setCommand}
          placeholder="Type a command..."
          placeholderTextColor={c.muted}
          onSubmitEditing={() => run(command, { m: model, t: threads, c: mode, exec: executeActions })}
          returnKeyType="go"
        />
        <Button
          label={busy === 'parse' ? 'Thinking...' : executeActions ? 'Run' : 'Parse (dry run)'}
          onPress={() => run(command, { m: model, t: threads, c: mode, exec: executeActions })}
          disabled={!!busy || missing || !command.trim()}
        />
        <View style={[styles.row, { marginTop: 8 }]}>
          {EXAMPLES.map((e) => (
            <Chip key={e} label={e} onPress={() => setCommand(e)} disabled={!!busy} />
          ))}
        </View>

        {!!status && <Text style={[styles.status, { color: c.muted }]}>{busy ? <ActivityIndicator size="small" /> : null} {status}</Text>}

        {result && (
          <View style={[styles.card, { backgroundColor: c.card, borderColor: result.parsed ? c.ok : c.bad }]}>
            <Text style={[styles.mono, { color: c.fg }]}>{result.parsed ? JSON.stringify(result.parsed, null, 2) : result.text}</Text>
            {!result.parsed && <Text style={{ color: c.bad, marginTop: 6 }}>{result.errors.join('; ')}</Text>}
            <Text style={[styles.meta, { color: c.muted }]}>
              {result.retried ? 'retried with grammar | ' : ''}{result.latencyMs} ms total | {result.timings.prompt_n} new prompt tok ({result.timings.cache_n} cached) in{' '}
              {Math.round(result.timings.prompt_ms)} ms | {result.timings.predicted_n} tok at {result.timings.predicted_per_second.toFixed(1)} tok/s
            </Text>
          </View>
        )}
        {action && <Text style={[styles.action, { color: action.ok ? c.ok : c.bad }]}>{action.ok ? 'Done: ' : 'Failed: '}{action.message}</Text>}

        <Text style={[styles.section, { color: c.fg }]}>Evaluation</Text>
        <View style={styles.row}>
          <Button kind="ghost" label="Eval this model" onPress={() => evalRuns([{ m: model, c: mode }], threads)} disabled={!!busy || missing} />
          <Button kind="ghost" label="Eval FT vs base" onPress={() => evalRuns(MODELS.filter((m) => installed.has(m.file) && m.id !== 'qwen2.5-1.5b').map((m) => ({ m, c: m.finetuned ? 'auto' : 'free' })), threads)} disabled={!!busy} />
          <Button kind="ghost" label="Bench threads" onPress={() => runBench(model, THREADS)} disabled={!!busy || missing} />
          {busy === 'eval' && <Button kind="ghost" label="Stop" onPress={() => (stopRef.current = true)} />}
        </View>
        {!!progress && <Text style={[styles.mono, { color: c.muted, marginTop: 6 }]}>{progress}</Text>}
        {summaries.map((s) => (
          <View key={s.file} style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={{ color: c.fg, fontWeight: '600' }}>
              {s.model} - {s.mode} - {s.threads}t (n={s.n})
            </Text>
            <Text style={[styles.mono, { color: c.fg }]}>
              JSON {s.jsonParseRate}% | schema {s.schemaValidRate}% | intent {s.intentAccuracy}%{s.mode === 'auto' ? ` | retry ${s.retryRate}%` : ''}{'\n'}
              p50 {s.latencyP50} ms | p95 {s.latencyP95} ms | gen {s.genTokPerSec} tok/s
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const lightColors = { bg: '#f7f7f8', fg: '#111', muted: '#666', card: '#fff', border: '#ddd', ok: '#1a7f37', bad: '#c62828' };
const darkColors = { bg: '#0f1115', fg: '#eee', muted: '#999', card: '#181b21', border: '#333', ok: '#4ac26b', bad: '#ff6b6b' };

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingTop: 48, paddingBottom: 64 },
  title: { fontSize: 28, fontWeight: '700' },
  subtitle: { marginBottom: 12 },
  label: { marginTop: 10, marginBottom: 4, fontSize: 12, textTransform: 'uppercase' },
  section: { fontSize: 18, fontWeight: '700', marginTop: 24, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: '#8884' },
  chipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText: { color: '#888', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16, marginTop: 14, marginBottom: 8 },
  button: { backgroundColor: '#2563eb', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center' },
  buttonGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#2563eb' },
  buttonText: { color: '#fff', fontWeight: '600' },
  buttonGhostText: { color: '#2563eb' },
  dim: { opacity: 0.4 },
  status: { marginTop: 12 },
  card: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 12 },
  mono: { fontFamily: 'monospace', fontSize: 13 },
  meta: { marginTop: 8, fontSize: 12 },
  action: { marginTop: 10, fontSize: 15, fontWeight: '600' },
});
