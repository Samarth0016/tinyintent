import type { NativeCompletionResultTimings } from 'llama.rn';

/** The one-line latency readout from the original developer screen. */
export function timingLine(r: { latencyMs: number; timings: NativeCompletionResultTimings }): string {
  const t = r.timings;
  return (
    `${r.latencyMs} ms total | ${t.prompt_n} new prompt tok (${t.cache_n} cached) in ` +
    `${Math.round(t.prompt_ms)} ms | ${t.predicted_n} tok at ${t.predicted_per_second.toFixed(1)} tok/s`
  );
}
