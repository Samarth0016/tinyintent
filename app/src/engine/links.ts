/**
 * Deep links used to drive the app from the PC (scripts/ti.sh). Semantics must stay identical to the
 * original App.tsx handler:
 *   tinyintent://parse?text=torch%20on&model=qwen3-0.6b&threads=6&exec=1&mode=free
 *   tinyintent://eval?models=all|id,id&threads=4[&mode=constrained|free]
 *   tinyintent://bench?model=qwen3-0.6b&threads=2,4,6,8
 */
export type LinkCommand =
  | { kind: 'parse'; text: string; model: string | null; threads: number; constrained: boolean; exec: boolean }
  | { kind: 'eval'; models: string[] | 'all'; threads: number; modes: boolean[] }
  | { kind: 'bench'; model: string | null; threads: number[] };

const COMMANDS = new Set(['parse', 'eval', 'bench']);

/** Accepts `tinyintent://host?query` or `/host?query` (what expo-router hands to +native-intent). */
function split(input: string): { host: string; q: (k: string) => string | null } | null {
  // Parsed by hand: React Native's own URL polyfill only understands http(s) hosts.
  const full = input.startsWith('/') ? `tinyintent:/${input}` : input;
  const m = /^tinyintent:\/\/([^/?#]*)[^?#]*(?:\?([^#]*))?/.exec(full);
  if (!m) return null;
  const params = new URLSearchParams(m[2] ?? '');
  return { host: m[1], q: (k) => params.get(k) };
}

export function parseLink(url: string): LinkCommand | null {
  const s = split(url);
  if (!s || !COMMANDS.has(s.host)) return null;
  const { q } = s;
  const threads = Number(q('threads')) || 4;
  const constrained = q('mode') !== 'free';
  if (s.host === 'parse') {
    return { kind: 'parse', text: q('text') ?? '', model: q('model'), threads, constrained, exec: q('exec') === '1' };
  }
  if (s.host === 'eval') {
    const m = q('models');
    return {
      kind: 'eval',
      models: m === 'all' || !m ? 'all' : m.split(','),
      threads,
      modes: q('mode') ? [constrained] : [true, false],
    };
  }
  return { kind: 'bench', model: q('model'), threads: (q('threads') ?? '2,4,6,8').split(',').map(Number) };
}

/** Which screen a deep link should land on; anything that is not a command keeps its path. */
export function routeForLink(path: string): string {
  const cmd = parseLink(path);
  if (!cmd) return path;
  return cmd.kind === 'parse' ? '/' : '/developer';
}
