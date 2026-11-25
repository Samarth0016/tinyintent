import type { ActionResult } from '../actions';
import type { Parsed } from '../validate';
import { reminderStart } from '../time.ts';

/**
 * Turns a parsed command (+ what the dispatcher reported) into the answer card the assistant shows and
 * the sentence it speaks. Pure: dates are formatted by hand so Node tests and Hermes agree.
 */

export type Tone = 'orange' | 'pink' | 'purple' | 'blue' | 'neutral';

export type GlyphName =
  | 'timer'
  | 'alarm'
  | 'calendar'
  | 'message'
  | 'whatsapp'
  | 'call'
  | 'youtube'
  | 'spotify'
  | 'app'
  | 'flashlight'
  | 'volume'
  | 'settings'
  | 'search'
  | 'navigate'
  | 'note'
  | 'unknown';

export type SnippetLayout =
  | { kind: 'timer'; seconds: number; label: string | null }
  | { kind: 'alarm'; time: string; meridiem: 'AM' | 'PM'; label: string | null; days: string | null }
  | { kind: 'reminder'; text: string; when: string }
  | { kind: 'message'; contact: string; text: string; via: 'SMS' | 'WhatsApp' }
  | { kind: 'call'; contact: string; initials: string }
  | { kind: 'media'; query: string; via: 'YouTube' | 'Spotify' }
  | { kind: 'app'; name: string }
  | { kind: 'toggle'; label: string; on: boolean }
  | { kind: 'volume'; action: string; level: number | null }
  | { kind: 'setting'; name: string }
  | { kind: 'search'; query: string }
  | { kind: 'route'; destination: string; mode: string | null }
  | { kind: 'note'; text: string }
  | { kind: 'unknown'; reason: string };

export type Snippet = {
  intent: string;
  tone: Tone;
  glyph: GlyphName;
  app: string;
  spoken: string;
  layout: SnippetLayout;
  /** `text` is empty unless there is a next step for the user or something failed. */
  status: { ok: boolean; text: string };
  /** What the dispatcher / validator actually reported, for the Details view. */
  receipt: string | null;
};

type E = Record<string, any>;
type Body = Omit<Snippet, 'intent' | 'status' | 'receipt'> & { next?: string };

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
const pad2 = (n: number) => String(n).padStart(2, '0');
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const titleCase = (s: string) => s.trim().split(/\s+/).map(capitalise).join(' ');
const SMALL_WORDS = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'near', 'of', 'on', 'the', 'to']);

/** "starbucks on fc road" -> "Starbucks on Fc Road"; words that already have capitals are kept. */
export function nameCase(s: string): string {
  return String(s)
    .trim()
    .split(/\s+/)
    .map((w, i) => (/[A-Z]/.test(w) || (i > 0 && SMALL_WORDS.has(w)) ? w : capitalise(w)))
    .join(' ');
}

const MISSING: Record<string, string> = {
  'missing duration': 'Say how long, like “set a timer for 5 minutes”.',
  'missing time': 'Say a time, like “wake me up at 7 am”.',
  'missing text': 'Say the message too, like “text Mom I’m on my way”.',
  'missing contact': 'Say who, like “call Mom”.',
  'missing query': 'Say what to look for, like “play lofi beats”.',
  'missing app': 'Say which app, like “open WhatsApp”.',
  'missing destination': 'Say where, like “directions to Pune Station”.',
};

/**
 * The model's `reason` for `unknown` (an enum in the research schema: chit-chat, unsupported task,
 * gibberish, missing <entity>) as what the assistant says and shows. The app is single-turn, so a
 * missing-info answer shows how to say the whole command again.
 */
export function unknownCopy(raw: string): { spoken: string; reason: string } {
  const r = raw.toLowerCase().trim();
  if (MISSING[r]) return { spoken: 'I need a little more to do that.', reason: MISSING[r] };
  if (/gibberish|unclear speech|nonsense/.test(r)) return { spoken: 'Sorry, I didn’t catch that.', reason: 'Try saying it another way.' };
  const spoken = 'Sorry, I can’t help with that yet.';
  if (/chit|chat|small talk|greet|joke|opinion/.test(r)) return { spoken, reason: 'I do phone actions, like timers, messages and directions.' };
  if (/missing|unclear|ambiguous|incomplete|which|who|when/.test(r)) return { spoken, reason: 'Tell me who or when, and try again.' };
  return { spoken, reason: 'I can’t do that on this phone yet.' };
}

export function durationWords(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts = [h && plural(h, 'hour'), m && plural(m, 'minute'), s && plural(s, 'second')].filter(Boolean);
  return parts.length ? parts.join(' ') : '0 seconds';
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad2(m)}:${pad2(s % 60)}` : `${m}:${pad2(s % 60)}`;
}

export function time12(hhmm: string): { time: string; meridiem: 'AM' | 'PM' } {
  const [h, m] = hhmm.split(':').map(Number);
  return { time: `${h % 12 || 12}:${pad2(m)}`, meridiem: h < 12 ? 'AM' : 'PM' };
}

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function dayList(days: string[]): string {
  const set = new Set(days);
  const has = (ds: string[]) => ds.length === set.size && ds.every((x) => set.has(x));
  if (has(WEEK)) return 'Every day';
  if (has(WEEK.slice(0, 5))) return 'Weekdays';
  if (has(WEEK.slice(5))) return 'Weekends';
  return WEEK.filter((x) => set.has(x)).map(capitalise).join(', ');
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `{ day: 'Tomorrow', time: '9:00 AM' }`; time is null for all-day reminders. */
function whenParts(begin: Date, allDay: boolean, now: Date): { day: string; time: string | null } {
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((midnight(begin) - midnight(now)) / 86_400_000);
  const day =
    diff === 0
      ? 'Today'
      : diff === 1
        ? 'Tomorrow'
        : diff > 1 && diff < 7
          ? WEEKDAY_NAMES[begin.getDay()]
          : `${WEEKDAY_NAMES[begin.getDay()].slice(0, 3)} ${begin.getDate()} ${MONTHS[begin.getMonth()]}`;
  if (allDay) return { day, time: null };
  const t = time12(`${begin.getHours()}:${begin.getMinutes()}`);
  return { day, time: `${t.time} ${t.meridiem}` };
}

const SETTING_NAMES: Record<string, string> = { wifi: 'Wi-Fi' };
const NAV_MODE_NAMES: Record<string, string> = {
  driving: 'Driving',
  walking: 'Walking',
  transit: 'Transit',
  bicycling: 'Cycling',
};
const VOLUME_SPOKEN: Record<string, string> = {
  up: 'Volume up.',
  down: 'Volume down.',
  mute: 'Muted.',
  unmute: 'Unmuted.',
};

function body(intent: string, e: E, action: ActionResult | null, now: Date): Body {
  switch (intent) {
    case 'set_timer':
      return {
        tone: 'orange',
        glyph: 'timer',
        app: 'Clock',
        spoken: `Timer set for ${durationWords(e.duration_seconds)}.`,
        layout: { kind: 'timer', seconds: e.duration_seconds, label: e.label ?? null },
      };
    case 'set_alarm': {
      const t = time12(e.time);
      const days = Array.isArray(e.days) && e.days.length ? dayList(e.days) : null;
      const daysSpoken =
        days === null ? '' : days === 'Every day' ? ' every day' : ` on ${/^Week/.test(days) ? days.toLowerCase() : days}`;
      return {
        tone: 'orange',
        glyph: 'alarm',
        app: 'Clock',
        spoken: `Alarm set for ${t.time} ${t.meridiem}${daysSpoken}.`,
        layout: { kind: 'alarm', time: t.time, meridiem: t.meridiem, label: e.label ?? null, days },
      };
    }
    case 'create_reminder': {
      const { begin, allDay } = reminderStart(e, now);
      const w = whenParts(begin, allDay, now);
      const spokenDay = w.day === 'Today' || w.day === 'Tomorrow' ? w.day.toLowerCase() : w.day;
      return {
        tone: 'orange',
        glyph: 'calendar',
        app: 'Calendar',
        spoken: `Reminder ready for ${spokenDay}${w.time ? ` at ${w.time}` : ''}. Save it in Calendar.`,
        layout: { kind: 'reminder', text: e.text, when: w.time ? `${w.day}, ${w.time}` : w.day },
      };
    }
    case 'send_message': {
      const wa = e.app === 'whatsapp';
      const contact = nameCase(e.contact);
      return {
        tone: 'pink',
        glyph: wa ? 'whatsapp' : 'message',
        app: wa ? 'WhatsApp' : 'Messages',
        spoken: `Here’s your message to ${contact}.`,
        layout: { kind: 'message', contact, text: e.text, via: wa ? 'WhatsApp' : 'SMS' },
        next: `Tap Send in ${wa ? 'WhatsApp' : 'Messages'} to send it.`,
      };
    }
    case 'call_contact': {
      const contact = nameCase(e.contact);
      const initials = contact
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase())
        .join('');
      return {
        tone: 'pink',
        glyph: 'call',
        app: 'Phone',
        spoken: `Ready to call ${contact}.`,
        layout: { kind: 'call', contact, initials },
        next: 'Tap Call in the dialer.',
      };
    }
    case 'play_media': {
      const spotify = e.app === 'spotify';
      const via = spotify ? 'Spotify' : 'YouTube';
      return {
        tone: 'blue',
        glyph: spotify ? 'spotify' : 'youtube',
        app: via,
        spoken: `Searching ${via} for ${e.query}.`,
        layout: { kind: 'media', query: e.query, via },
      };
    }
    case 'open_app': {
      const opened = action?.ok && action.message.startsWith('Opened ') ? action.message.slice(7) : null;
      const name = opened ?? titleCase(String(e.app));
      return { tone: 'blue', glyph: 'app', app: 'Apps', spoken: `Opening ${name}.`, layout: { kind: 'app', name } };
    }
    case 'flashlight': {
      const on = e.state === 'on';
      return {
        tone: 'purple',
        glyph: 'flashlight',
        app: 'Flashlight',
        spoken: `Flashlight ${on ? 'on' : 'off'}.`,
        layout: { kind: 'toggle', label: 'Flashlight', on },
      };
    }
    case 'set_volume': {
      const reported = action?.ok ? /(\d+)%\s*$/.exec(action.message) : null;
      const level = e.action === 'set' && typeof e.level === 'number' ? e.level : reported ? Number(reported[1]) : null;
      return {
        tone: 'purple',
        glyph: 'volume',
        app: 'Volume',
        spoken: e.action === 'set' ? `Volume set to ${e.level ?? 50}%.` : (VOLUME_SPOKEN[e.action] ?? 'Volume changed.'),
        layout: { kind: 'volume', action: e.action, level },
      };
    }
    case 'open_setting': {
      const name = SETTING_NAMES[e.setting] ?? capitalise(String(e.setting).replace(/_/g, ' '));
      return {
        tone: 'purple',
        glyph: 'settings',
        app: 'Settings',
        spoken: `Opening ${name} settings.`,
        layout: { kind: 'setting', name },
      };
    }
    case 'web_search':
      return {
        tone: 'blue',
        glyph: 'search',
        app: 'Google',
        spoken: `Searching the web for ${e.query}.`,
        layout: { kind: 'search', query: e.query },
      };
    case 'navigate': {
      const destination = nameCase(e.destination);
      return {
        tone: 'blue',
        glyph: 'navigate',
        app: 'Maps',
        spoken: `Getting directions to ${destination}.`,
        layout: { kind: 'route', destination, mode: NAV_MODE_NAMES[e.mode] ?? null },
      };
    }
    case 'add_note':
      return {
        tone: 'orange',
        glyph: 'note',
        app: 'Notes',
        spoken: 'Saved to your notes.',
        layout: { kind: 'note', text: e.text },
      };
    default: {
      const u = unknownCopy(String(e.reason ?? ''));
      return { tone: 'neutral', glyph: 'unknown', app: 'TinyIntent', spoken: u.spoken, layout: { kind: 'unknown', reason: u.reason } };
    }
  }
}

const CONTACT_NOT_FOUND = /contact .* not found/i;

/** What to say when the dispatcher threw: an authored sentence, never the raw exception. */
function failure(intent: string, layout: SnippetLayout, message: string): { spoken: string; next: string } {
  const who = layout.kind === 'message' || layout.kind === 'call' ? layout.contact : '';
  if (who && CONTACT_NOT_FOUND.test(message)) {
    return { spoken: `I couldn’t find ${who} in your contacts.`, next: 'Check the name in Contacts and try again.' };
  }
  const spoken: Record<string, string> = {
    set_timer: 'I couldn’t start a timer in Clock.',
    set_alarm: 'I couldn’t set the alarm in Clock.',
    create_reminder: 'I couldn’t open Calendar.',
    send_message: `I couldn’t open ${layout.kind === 'message' && layout.via === 'WhatsApp' ? 'WhatsApp' : 'Messages'}.`,
    call_contact: 'I couldn’t open the dialer.',
    play_media: `I couldn’t open ${layout.kind === 'media' ? layout.via : 'the player'}.`,
    open_app: `No app called ${layout.kind === 'app' ? layout.name : 'that'} is installed.`,
    flashlight: 'I couldn’t switch the flashlight.',
    set_volume: 'I couldn’t change the volume.',
    open_setting: 'I couldn’t open Settings.',
    web_search: 'I couldn’t open the browser.',
    navigate: 'I couldn’t open Maps.',
    add_note: 'I couldn’t save the note.',
  };
  return { spoken: spoken[intent] ?? 'Something went wrong on the phone.', next: '' };
}

export function describe(p: Parsed, action: ActionResult | null, now = new Date()): Snippet {
  const { next, ...b } = body(p.intent, p.entities as E, action, now);
  const receipt = action?.message ?? null;
  if (action && !action.ok) {
    const f = failure(p.intent, b.layout, action.message);
    return { ...b, intent: p.intent, spoken: f.spoken, status: { ok: false, text: f.next }, receipt };
  }
  // The SMS composer opened, but without a recipient: say so rather than "Tap Send".
  if (action && b.layout.kind === 'message' && CONTACT_NOT_FOUND.test(action.message)) {
    const text = `${b.layout.contact} isn’t in your contacts. Add the recipient in Messages.`;
    return { ...b, intent: p.intent, status: { ok: false, text }, receipt };
  }
  return {
    ...b,
    intent: p.intent,
    status: { ok: true, text: action ? (next ?? '') : 'Dry run · nothing was executed' },
    receipt,
  };
}

function problem(spoken: string, reason: string, receipt: string): Snippet {
  return {
    intent: 'unknown',
    tone: 'neutral',
    glyph: 'unknown',
    app: 'TinyIntent',
    spoken,
    layout: { kind: 'unknown', reason },
    status: { ok: false, text: '' },
    receipt,
  };
}

/** The model answered, but not with a valid command (the validator's errors go to Details). */
export function describeFailure(errors: string[]): Snippet {
  return problem('I couldn’t turn that into a command.', 'Try saying it another way.', errors.join('; '));
}

/** Something failed before a result existed (model missing, load error...). */
export function describeError(message: string): Snippet {
  return problem('Something went wrong.', message, message);
}
