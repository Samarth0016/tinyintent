import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking } from 'react-native';
import { execute, type ActionResult } from '../actions';
import { runEval, type EvalSummary } from '../eval';
import { bench, loadModel, parseCommand, type ParseResult } from '../llm';
import { MODELS, installedModels, type ModelInfo } from '../models';
import { parseLink } from './links';
import { createSerialQueue } from './serialQueue';
import { useLatest } from './useLatest';

/**
 * Everything that used to live in App.tsx: model loading, parsing, executing, eval/bench and the
 * `tinyintent://` deep links used by scripts/ti.sh. The `[tinyintent] ...` log lines below are parsed
 * by scripts/ti.sh and scripts/pull_results.ps1 - keep their text and JSON keys unchanged.
 */

export type Source = 'voice' | 'typed' | 'link';

export type RequestState = {
  id: number;
  text: string;
  source: Source;
  phase: 'thinking' | 'done' | 'error';
  result: ParseResult | null;
  action: ActionResult | null;
  error: string | null;
  executed: boolean;
  settledAt: number | null;
};

export type Settings = {
  model: ModelInfo;
  threads: number;
  constrained: boolean;
  execute: boolean;
  localeOverride: string | null;
};

export type ModelState = { state: 'idle' | 'loading' | 'ready' | 'missing' | 'error'; message: string };

export type LogEntry = {
  id: number;
  at: number;
  text: string;
  source: Source;
  intent: string | null;
  ok: boolean;
  latencyMs: number | null;
};

type Busy = 'parse' | 'eval' | 'bench' | null;
type RunOpts = { m: ModelInfo; t: number; c: boolean; exec: boolean };

export type Engine = {
  settings: Settings;
  updateSettings(p: Partial<Settings>): void;
  model: ModelState;
  installed: Set<string>;
  request: RequestState | null;
  ask(text: string, source: 'voice' | 'typed'): void;
  parseNow(text: string): void;
  /** The user backed out while it was thinking: let the parse finish, but never perform its action. */
  discard(id: number): void;
  log: LogEntry[];
  busy: Busy;
  status: string;
  progress: string;
  summaries: EvalSummary[];
  evalModels(runs: { m: ModelInfo; c: boolean }[], threads: number): void;
  benchThreads(m: ModelInfo, threads: number[]): void;
  stopEval(): void;
  /** null until Linking.getInitialURL() resolves. */
  launchedByLink: boolean | null;
};

export const MODEL_MISSING = 'Model not installed. Push models from the PC with scripts/push_models.ps1.';
const EVAL_RUNNING = 'An evaluation is running. Try again when it finishes.';
const DEFAULT_SETTINGS: Settings = { model: MODELS[0], threads: 6, constrained: true, execute: true, localeOverride: null };
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const EngineContext = createContext<Engine | null>(null);

function readInstalled(): { installed: Set<string>; error: string } {
  try {
    return { installed: installedModels(), error: '' };
  } catch (e) {
    return { installed: new Set(), error: String(e) };
  }
}

export function EngineProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readInstalled);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loadState, setModel] = useState<ModelState>({ state: 'idle', message: '' });
  const [installed] = useState<Set<string>>(initial.installed);
  const [request, setRequest] = useState<RequestState | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [busy, setBusy] = useState<Busy>(null);
  const [status, setStatus] = useState(initial.error);
  const [progress, setProgress] = useState('');
  const [summaries, setSummaries] = useState<EvalSummary[]>([]);
  const [launchedByLink, setLaunchedByLink] = useState<boolean | null>(null);

  const [queue] = useState(createSerialQueue);
  const stopRef = useRef(false);
  const busyRef = useRef<Busy>(null);
  const installedRef = useLatest(installed);
  const reqId = useRef(0);
  const discarded = useRef(new Set<number>());
  const logId = useRef(0);

  const guard = useCallback(async (label: Exclude<Busy, null>, fn: () => Promise<void>) => {
    busyRef.current = label;
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      const msg = errorText(e);
      setStatus(`Error: ${msg}`);
      console.log(`[tinyintent] error ${msg}`);
    } finally {
      busyRef.current = null;
      setBusy(null);
    }
  }, []);

  const ensureModel = useCallback(async (m: ModelInfo, t: number) => {
    setStatus(`Loading ${m.label} (${t} threads)...`);
    setModel({ state: 'loading', message: `Loading ${m.label}` });
    try {
      const ms = await loadModel(m, t);
      setStatus(`${m.label} ready${ms ? ` - loaded in ${(ms / 1000).toFixed(1)}s` : ''}`);
      setModel({ state: 'ready', message: `${m.label} ready` });
    } catch (e) {
      setModel({ state: 'error', message: errorText(e) });
      throw e;
    }
  }, []);

  const addLog = useCallback((e: Omit<LogEntry, 'id' | 'at'>) => {
    logId.current += 1;
    const entry = { ...e, id: logId.current, at: Date.now() };
    setLog((prev) => [entry, ...prev].slice(0, 100));
  }, []);

  const run = useCallback(
    (text: string, opts: RunOpts, source: Source) => {
      const id = ++reqId.current;
      const settle = (patch: Partial<RequestState>) =>
        setRequest((r) => (r && r.id === id ? { ...r, ...patch, settledAt: Date.now() } : r));
      setRequest({ id, text, source, phase: 'thinking', result: null, action: null, error: null, executed: opts.exec, settledAt: null });
      if (source !== 'link' && (busyRef.current === 'eval' || busyRef.current === 'bench')) {
        settle({ phase: 'error', error: EVAL_RUNNING });
        return;
      }
      guard('parse', () =>
        queue(async () => {
          try {
            if (source !== 'link' && installedRef.current.size > 0 && !installedRef.current.has(opts.m.file)) {
              throw new Error(MODEL_MISSING);
            }
            await ensureModel(opts.m, opts.t);
            const r = await parseCommand(text, opts.c);
            console.log(`[tinyintent] parse ${JSON.stringify({ input: text, model: opts.m.id, constrained: opts.c, text: r.text, valid: !r.errors.length, latencyMs: r.latencyMs, timings: r.timings })}`);
            let a: ActionResult | null = null;
            if (opts.exec && r.parsed && !discarded.current.has(id)) {
              a = await execute(r.parsed);
              console.log(`[tinyintent] action ${JSON.stringify(a)}`);
            }
            settle({ phase: 'done', result: r, action: a });
            addLog({ text, source, intent: r.parsed?.intent ?? null, ok: !!r.parsed && (a?.ok ?? true), latencyMs: r.latencyMs });
          } catch (e) {
            settle({ phase: 'error', error: errorText(e) });
            addLog({ text, source, intent: null, ok: false, latencyMs: null });
            throw e;
          }
        }),
      );
    },
    [guard, queue, ensureModel, addLog, installedRef],
  );

  const evalModels = useCallback(
    (runs: { m: ModelInfo; c: boolean }[], t: number) =>
      guard('eval', () =>
        queue(async () => {
          stopRef.current = false;
          await activateKeepAwakeAsync();
          try {
            for (const r of runs) {
              if (stopRef.current) break;
              setStatus(`Eval ${r.m.label} - ${r.c ? 'constrained' : 'free'} - ${t} threads`);
              const s = await runEval(r.m, r.c, t, (done, total, last) =>
                setProgress(`${done}/${total}  last ${last?.latencyMs ?? 0} ms`), () => stopRef.current);
              setSummaries((prev) => [s, ...prev]);
              console.log(`[tinyintent] eval ${JSON.stringify(s)}`);
            }
            setStatus('Eval finished');
            console.log('[tinyintent] eval-done');
          } finally {
            deactivateKeepAwake();
            setModel({ state: 'idle', message: '' });
          }
        }),
      ),
    [guard, queue],
  );

  const benchThreads = useCallback(
    (m: ModelInfo, ts: number[]) =>
      guard('bench', () =>
        queue(async () => {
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
      ),
    [guard, queue, ensureModel],
  );

  // Deep links for driving the app from the PC (see src/engine/links.ts and scripts/ti.sh).
  const handlers = useLatest({ run, evalModels, benchThreads });
  useEffect(() => {
    const pick = (id: string | null) => MODELS.find((x) => x.id === id) ?? MODELS[0];
    const handle = (url: string | null) => {
      const cmd = url ? parseLink(url) : null;
      if (!cmd) return;
      const h = handlers.current;
      if (cmd.kind === 'parse') h.run(cmd.text, { m: pick(cmd.model), t: cmd.threads, c: cmd.constrained, exec: cmd.exec }, 'link');
      if (cmd.kind === 'eval') {
        const ms = cmd.models === 'all' ? MODELS : MODELS.filter((x) => (cmd.models as string[]).includes(x.id));
        h.evalModels(ms.flatMap((m) => cmd.modes.map((mode) => ({ m, c: mode }))), cmd.threads);
      }
      if (cmd.kind === 'bench') h.benchThreads(pick(cmd.model), cmd.threads);
    };
    Linking.getInitialURL().then((url) => {
      setLaunchedByLink(!!(url && parseLink(url)));
      handle(url);
    });
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, [handlers]);

  // Preload the chosen model so the first command does not pay the load time. Skipped when the app was
  // launched by a deep link, so scripted runs load exactly the model and thread count they asked for.
  const modelMissing = installed.size > 0 && !installed.has(settings.model.file);
  useEffect(() => {
    if (launchedByLink !== false || modelMissing) return;
    queue(() => ensureModel(settings.model, settings.threads)).catch((e) => console.log(`[ui] preload failed: ${errorText(e)}`));
  }, [launchedByLink, modelMissing, settings.model, settings.threads, queue, ensureModel]);
  const model = useMemo<ModelState>(() => (modelMissing ? { state: 'missing', message: MODEL_MISSING } : loadState), [modelMissing, loadState]);

  const updateSettings = useCallback((p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p })), []);
  const ask = useCallback(
    (text: string, source: 'voice' | 'typed') =>
      run(text, { m: settings.model, t: settings.threads, c: settings.constrained, exec: settings.execute }, source),
    [run, settings],
  );
  const parseNow = useCallback((text: string) => ask(text, 'typed'), [ask]);
  const discard = useCallback((id: number) => {
    discarded.current.add(id);
  }, []);
  const stopEval = useCallback(() => {
    stopRef.current = true;
  }, []);

  const engine = useMemo<Engine>(
    () => ({
      settings,
      updateSettings,
      model,
      installed,
      request,
      ask,
      parseNow,
      discard,
      log,
      busy,
      status,
      progress,
      summaries,
      evalModels,
      benchThreads,
      stopEval,
      launchedByLink,
    }),
    [settings, updateSettings, model, installed, request, ask, parseNow, discard, log, busy, status, progress, summaries, evalModels, benchThreads, stopEval, launchedByLink],
  );
  return <EngineContext.Provider value={engine}>{children}</EngineContext.Provider>;
}

export function useEngine(): Engine {
  const e = useContext(EngineContext);
  if (!e) throw new Error('useEngine must be used inside <EngineProvider>');
  return e;
}
