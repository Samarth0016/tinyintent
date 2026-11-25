import type { NativeCompletionResultTimings } from 'llama.rn';
import type { ModelInfo } from './models';
import type { Parsed } from './validate';

/**
 * Web preview stand-in for llama.rn: a keyword matcher with realistic delays, so the UI can be
 * designed in a browser. `?slow=1` keeps every parse "thinking" for a minute.
 */

export type ParseResult = {
  text: string;
  parsed: Parsed | null;
  jsonOk: boolean;
  errors: string[];
  latencyMs: number;
  timings: NativeCompletionResultTimings;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const slow = () => /[?&]slow=1\b/.test(globalThis.location?.search ?? '');
let loadedKey = '';

export const loadedModel = () => loadedKey || null;

export async function loadModel(model: ModelInfo, nThreads: number): Promise<number> {
  const key = `${model.id}@${nThreads}`;
  if (loadedKey === key) return 0;
  await sleep(600);
  loadedKey = key;
  return 600;
}

export async function releaseModel() {
  loadedKey = '';
}

const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : (NUMBER_WORDS[s] ?? 1));

function hhmm(raw: string): string {
  const m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/.exec(raw);
  if (!m) return '07:00';
  let h = Number(m[1]) % 12;
  if (m[3] === 'pm') h += 12;
  if (!m[3] && Number(m[1]) === 12) h = 12;
  return `${String(h).padStart(2, '0')}:${m[2] ?? '00'}`;
}

function match(c: string): Parsed {
  const s = c.toLowerCase().trim();
  let m: RegExpExecArray | null;
  if ((m = /timer for (\w+) (second|minute|hour)/.exec(s))) {
    const unit = m[2] === 'second' ? 1 : m[2] === 'minute' ? 60 : 3600;
    return { intent: 'set_timer', entities: { duration_seconds: num(m[1]) * unit } };
  }
  if (/flash ?light|torch/.test(s)) return { intent: 'flashlight', entities: { state: /off/.test(s) ? 'off' : 'on' } };
  if ((m = /remind me (today|tomorrow|on \w+)?\s*(?:at ([\d:]+\s*(?:am|pm)?))?\s*to (.+)/.exec(s))) {
    const date = m[1]?.replace(/^on /, '');
    return { intent: 'create_reminder', entities: { text: m[3], ...(date ? { date } : {}), ...(m[2] ? { time: hhmm(m[2]) } : {}) } };
  }
  if ((m = /(?:alarm|wake me up)(?: for| at)? ([\d:]+\s*(?:am|pm)?)/.exec(s))) {
    return { intent: 'set_alarm', entities: { time: hhmm(m[1]), ...(/weekday/.test(s) ? { days: ['mon', 'tue', 'wed', 'thu', 'fri'] } : {}) } };
  }
  if ((m = /^(?:text|message|whatsapp|sms) (\w+) (.+)/i.exec(c.trim()))) {
    return { intent: 'send_message', entities: { contact: m[1].charAt(0).toUpperCase() + m[1].slice(1), text: m[2], ...(/whatsapp/.test(s) ? { app: 'whatsapp' } : {}) } };
  }
  if ((m = /^call (.+)/.exec(s))) return { intent: 'call_contact', entities: { contact: m[1].replace(/\b\w/g, (x) => x.toUpperCase()) } };
  if ((m = /^play (.+?)(?: on (youtube|spotify))?$/.exec(s))) {
    return { intent: 'play_media', entities: { query: m[1], ...(m[2] ? { app: m[2] } : {}) } };
  }
  if ((m = /volume (?:to )?(\d+)/.exec(s))) return { intent: 'set_volume', entities: { action: 'set', level: Number(m[1]) } };
  if (/volume up|louder/.test(s)) return { intent: 'set_volume', entities: { action: 'up' } };
  if (/volume down|quieter/.test(s)) return { intent: 'set_volume', entities: { action: 'down' } };
  if (/\bmute\b/.test(s)) return { intent: 'set_volume', entities: { action: 'mute' } };
  if (/wi-?fi/.test(s)) return { intent: 'open_setting', entities: { setting: 'wifi' } };
  if (/bluetooth/.test(s)) return { intent: 'open_setting', entities: { setting: 'bluetooth' } };
  if ((m = /(?:directions to|navigate to|take me to) (.+?)(?: by (car|bike|walking|transit))?$/.exec(s))) {
    const mode = { car: 'driving', bike: 'bicycling', walking: 'walking', transit: 'transit' }[m[2] ?? ''];
    return { intent: 'navigate', entities: { destination: m[1], ...(mode ? { mode } : {}) } };
  }
  if ((m = /^(?:note|add a note|save a note)[: ]+(.+)/.exec(s))) return { intent: 'add_note', entities: { text: m[1] } };
  if ((m = /^open (.+)/.exec(s))) return { intent: 'open_app', entities: { app: m[1] } };
  if (/^(what|who|when|where|how|why)\b|weather|news/.test(s)) return { intent: 'web_search', entities: { query: c.trim() } };
  return { intent: 'unknown', entities: { reason: 'chit-chat' } };
}

export async function parseCommand(command: string, _constrained: boolean): Promise<ParseResult> {
  const latencyMs = slow() ? 60_000 : 1800;
  await sleep(latencyMs);
  const parsed = match(command);
  return {
    text: JSON.stringify(parsed),
    parsed,
    jsonOk: true,
    errors: [],
    latencyMs,
    timings: {
      cache_n: 980,
      prompt_n: 14,
      prompt_ms: 301.6,
      prompt_per_token_ms: 21.5,
      prompt_per_second: 46.4,
      predicted_n: 24,
      predicted_ms: 1490,
      predicted_per_token_ms: 116.2,
      predicted_per_second: 8.6,
    },
  };
}

export async function bench(_pp = 256, _tg = 64) {
  await sleep(800);
  return { speedPp: 58.9, speedTg: 8.6 };
}
