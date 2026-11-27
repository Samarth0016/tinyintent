import { initLlama, type LlamaContext, type NativeCompletionResultTimings } from 'llama.rn';
import prompt from './generated/prompt.json';
import outputSchema from './generated/output.schema.json';
import { extractJson, validate, type Parsed } from './validate';
import { modelsDir, type ModelInfo } from './models';

/**
 * constrained: grammar-constrained JSON every time (valid, but +3-5 s on the A32).
 * free: plain greedy decoding.
 * auto: free first; if the answer fails validation, retry once constrained.
 */
export type DecodeMode = 'constrained' | 'free' | 'auto';
export const DECODE_MODES: DecodeMode[] = ['auto', 'free', 'constrained'];

export type ParseResult = {
  text: string;
  parsed: Parsed | null;
  jsonOk: boolean;
  errors: string[];
  latencyMs: number;
  timings: NativeCompletionResultTimings;
  /** auto mode only: the free answer failed validation and was redone with the grammar. */
  retried?: boolean;
  firstText?: string;
};

type Msg = { role: 'system' | 'user' | 'assistant'; content: string };

let ctx: LlamaContext | null = null;
let loadedKey = '';
let loadedInfo: ModelInfo | null = null;

export const loadedModel = () => (ctx ? loadedKey : null);

export async function loadModel(model: ModelInfo, nThreads: number): Promise<number> {
  const key = `${model.id}@${nThreads}`;
  if (ctx && loadedKey === key) return 0;
  await releaseModel();
  const t0 = Date.now();
  ctx = await initLlama({
    model: `file://${modelsDir()}/${model.file}`,
    n_ctx: model.finetuned ? 512 : 2048,
    n_batch: 512,
    n_threads: nThreads,
    n_parallel: 1,
    use_mlock: false,
  });
  loadedKey = key;
  loadedInfo = model;
  return Date.now() - t0;
}

export async function releaseModel() {
  if (ctx) await ctx.release();
  ctx = null;
  loadedKey = '';
  loadedInfo = null;
}

/** Fine-tuned models were trained on the short `finetune_system` prompt alone; base models need the long prompt + few-shot. */
function messages(command: string): Msg[] {
  if (loadedInfo?.finetuned) {
    return [
      { role: 'system', content: prompt.finetune_system },
      { role: 'user', content: command },
    ];
  }
  return [
    { role: 'system', content: prompt.system },
    ...(prompt.fewshot as Msg[]),
    { role: 'user', content: command },
  ];
}

async function complete(command: string, constrained: boolean) {
  const res = await ctx!.completion({
    messages: messages(command),
    jinja: true,
    enable_thinking: false,
    temperature: 0,
    n_predict: 128,
    ...(constrained
      ? { response_format: { type: 'json_schema' as const, json_schema: { strict: true, schema: outputSchema } } }
      : {}),
  });
  const text = (res.content || res.text || '').trim();
  const obj = extractJson(text);
  const errors = obj === undefined ? ['no JSON object found'] : validate(obj);
  return { text, obj, errors, timings: res.timings };
}

/** One command -> JSON. The system prompt (+ few-shot) prefix is identical every call, so llama.cpp reuses its KV cache. */
export async function parseCommand(command: string, mode: DecodeMode): Promise<ParseResult> {
  if (!ctx) throw new Error('No model loaded');
  const t0 = Date.now();
  let r = await complete(command, mode === 'constrained');
  let retried = false;
  let firstText: string | undefined;
  if (mode === 'auto' && r.errors.length) {
    firstText = r.text;
    retried = true;
    r = await complete(command, true);
  }
  return {
    text: r.text,
    parsed: r.errors.length ? null : (r.obj as Parsed),
    jsonOk: r.obj !== undefined,
    errors: r.errors,
    latencyMs: Date.now() - t0,
    timings: r.timings,
    ...(mode === 'auto' ? { retried, firstText } : {}),
  };
}

export async function bench(pp = 256, tg = 64) {
  if (!ctx) throw new Error('No model loaded');
  return ctx.bench(pp, tg, 1, 2);
}
