import { initLlama, type LlamaContext, type NativeCompletionResultTimings } from 'llama.rn';
import prompt from './generated/prompt.json';
import outputSchema from './generated/output.schema.json';
import { extractJson, validate, type Parsed } from './validate';
import { modelsDir, type ModelInfo } from './models';

export type ParseResult = {
  text: string;
  parsed: Parsed | null;
  jsonOk: boolean;
  errors: string[];
  latencyMs: number;
  timings: NativeCompletionResultTimings;
};

let ctx: LlamaContext | null = null;
let loadedKey = '';

export const loadedModel = () => (ctx ? loadedKey : null);

export async function loadModel(model: ModelInfo, nThreads: number): Promise<number> {
  const key = `${model.id}@${nThreads}`;
  if (ctx && loadedKey === key) return 0;
  await releaseModel();
  const t0 = Date.now();
  ctx = await initLlama({
    model: `file://${modelsDir()}/${model.file}`,
    n_ctx: 2048,
    n_batch: 512,
    n_threads: nThreads,
    n_parallel: 1,
    use_mlock: false,
  });
  loadedKey = key;
  return Date.now() - t0;
}

export async function releaseModel() {
  if (ctx) await ctx.release();
  ctx = null;
  loadedKey = '';
}

/** One command -> JSON. The system prompt + few-shot prefix is identical every call, so llama.cpp reuses its KV cache. */
export async function parseCommand(command: string, constrained: boolean): Promise<ParseResult> {
  if (!ctx) throw new Error('No model loaded');
  const t0 = Date.now();
  const res = await ctx.completion({
    messages: [
      { role: 'system', content: prompt.system },
      ...(prompt.fewshot as { role: 'user' | 'assistant'; content: string }[]),
      { role: 'user', content: command },
    ],
    jinja: true,
    enable_thinking: false,
    temperature: 0,
    n_predict: 128,
    ...(constrained
      ? { response_format: { type: 'json_schema' as const, json_schema: { strict: true, schema: outputSchema } } }
      : {}),
  });
  const latencyMs = Date.now() - t0;
  const text = (res.content || res.text || '').trim();
  const obj = extractJson(text);
  const errors = obj === undefined ? ['no JSON object found'] : validate(obj);
  return {
    text,
    parsed: errors.length ? null : (obj as Parsed),
    jsonOk: obj !== undefined,
    errors,
    latencyMs,
    timings: res.timings,
  };
}

export async function bench(pp = 256, tg = 64) {
  if (!ctx) throw new Error('No model loaded');
  return ctx.bench(pp, tg, 1, 2);
}
