import { Linking, PermissionsAndroid } from 'react-native';
import Actions from '../modules/tinyintent-actions';
import type { Parsed } from './validate';

/** Prefix for contact numbers stored without a country code (WhatsApp needs one). */
const DEFAULT_COUNTRY_CODE = '91';

export type ActionResult = { ok: boolean; message: string };
type E = Record<string, any>;

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// java.util.Calendar: SUNDAY=1 .. SATURDAY=7
const CAL_DAY: Record<string, number> = { sun: 1, mon: 2, tue: 3, wed: 4, thu: 5, fri: 6, sat: 7 };

const SETTINGS: Record<string, string> = {
  wifi: 'android.settings.panel.action.WIFI',
  bluetooth: 'android.settings.BLUETOOTH_SETTINGS',
  display: 'android.settings.DISPLAY_SETTINGS',
  sound: 'android.settings.SOUND_SETTINGS',
  battery: 'android.intent.action.POWER_USAGE_SUMMARY',
  location: 'android.settings.LOCATION_SOURCE_SETTINGS',
  airplane_mode: 'android.settings.AIRPLANE_MODE_SETTINGS',
  mobile_data: 'android.settings.panel.action.INTERNET_CONNECTIVITY',
  notifications: 'android.settings.NOTIFICATION_SETTINGS',
  storage: 'android.settings.INTERNAL_STORAGE_SETTINGS',
  apps: 'android.settings.APPLICATION_SETTINGS',
};

const APP_ALIASES: Record<string, string> = {
  'google maps': 'maps',
  'play store': 'play store',
  'google play': 'play store',
  photos: 'gallery',
  browser: 'chrome',
  phone: 'phone',
  dialer: 'phone',
};

const NAV_MODES = new Set(['driving', 'walking', 'transit', 'bicycling']);

function hm(time: string): [number, number] {
  const [h, m] = time.split(':').map(Number);
  return [h, m];
}

/** Resolve reminder entities (date/time/after_seconds) into an absolute start time. */
export function reminderStart(e: E, now = new Date()): { begin: Date; allDay: boolean } {
  if (e.after_seconds) return { begin: new Date(now.getTime() + e.after_seconds * 1000), allDay: false };
  const d = new Date(now);
  const date = String(e.date ?? '').toLowerCase().trim();
  if (date === 'tomorrow') d.setDate(d.getDate() + 1);
  else if (WEEKDAYS.includes(date)) {
    const diff = (WEEKDAYS.indexOf(date) - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + diff);
  } else if (/^\d{1,2}-\d{1,2}$/.test(date)) {
    const [mo, day] = date.split('-').map(Number);
    d.setMonth(mo - 1, day);
    if (d < now) d.setFullYear(d.getFullYear() + 1);
  }
  if (e.time) {
    const [h, m] = hm(e.time);
    d.setHours(h, m, 0, 0);
    if (!date && d < now) d.setDate(d.getDate() + 1);
    return { begin: d, allDay: false };
  }
  if (date) {
    d.setHours(9, 0, 0, 0);
    return { begin: d, allDay: true };
  }
  return { begin: new Date(now.getTime() + 60 * 60 * 1000), allDay: false };
}

async function lookupNumber(name: string): Promise<{ name: string; number: string } | null> {
  const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
  if (granted !== PermissionsAndroid.RESULTS.GRANTED) return null;
  return Actions.findContact(name);
}

function waNumber(number: string): string {
  const digits = number.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits.slice(1);
  const local = digits.replace(/^0+/, '');
  return local.length === 10 ? DEFAULT_COUNTRY_CODE + local : local;
}

const fmt = (d: Date) => d.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });

const handlers: Record<string, (e: E) => Promise<string>> = {
  async set_timer(e) {
    Actions.setTimer(e.duration_seconds, e.label ?? null, true);
    const m = Math.floor(e.duration_seconds / 60);
    const s = e.duration_seconds % 60;
    return `Timer started: ${m ? `${m}m ` : ''}${s ? `${s}s` : ''}`.trim();
  },
  async set_alarm(e) {
    const [h, m] = hm(e.time);
    const days = Array.isArray(e.days) ? e.days.map((d: string) => CAL_DAY[d]) : null;
    Actions.setAlarm(h, m, e.label ?? null, days, true);
    return `Alarm set for ${e.time}${days ? ` on ${e.days.join(', ')}` : ''}`;
  },
  async create_reminder(e) {
    const { begin, allDay } = reminderStart(e);
    Actions.insertCalendarEvent(e.text, begin.getTime(), allDay);
    return `Calendar opened: "${e.text}" at ${fmt(begin)} - tap Save`;
  },
  async send_message(e) {
    const c = await lookupNumber(e.contact);
    const body = encodeURIComponent(e.text);
    if (e.app === 'whatsapp') {
      if (!c) throw new Error(`Contact "${e.contact}" not found`);
      Actions.openUrl(`https://wa.me/${waNumber(c.number)}?text=${body}`, 'com.whatsapp');
      return `WhatsApp draft to ${c.name} - tap Send`;
    }
    await Linking.openURL(`smsto:${c ? encodeURIComponent(c.number) : ''}?body=${body}`);
    return c ? `SMS draft to ${c.name} - tap Send` : `Contact "${e.contact}" not found - SMS draft opened without recipient`;
  },
  async call_contact(e) {
    const c = await lookupNumber(e.contact);
    if (!c) throw new Error(`Contact "${e.contact}" not found`);
    await Linking.openURL(`tel:${encodeURIComponent(c.number)}`);
    return `Dialer opened for ${c.name} - tap Call`;
  },
  async play_media(e) {
    const q = encodeURIComponent(e.query);
    const via =
      e.app === 'spotify'
        ? Actions.openUrl(`spotify:search:${q}`, 'com.spotify.music')
        : Actions.openUrl(`https://www.youtube.com/results?search_query=${q}`, 'com.google.android.youtube');
    return `Searching ${e.app ?? 'youtube'} for "${e.query}"${via ? '' : ' (browser)'}`;
  },
  async open_app(e) {
    const name = String(e.app).toLowerCase().trim();
    const label = Actions.launchApp(APP_ALIASES[name] ?? name);
    if (!label) throw new Error(`No installed app matches "${e.app}"`);
    return `Opened ${label}`;
  },
  async flashlight(e) {
    Actions.setTorch(e.state === 'on');
    return `Flashlight ${e.state}`;
  },
  async set_volume(e) {
    const pct = Actions.setVolume(e.action, e.level ?? 50);
    return `Media volume ${e.action} -> ${pct}%`;
  },
  async open_setting(e) {
    try {
      Actions.openSettings(SETTINGS[e.setting]);
    } catch {
      Actions.openSettings('android.settings.SETTINGS');
    }
    return `Opened ${e.setting.replace('_', ' ')} settings`;
  },
  async web_search(e) {
    await Linking.openURL(`https://www.google.com/search?q=${encodeURIComponent(e.query)}`);
    return `Searching the web for "${e.query}"`;
  },
  async navigate(e) {
    const mode = NAV_MODES.has(e.mode) ? `&travelmode=${e.mode}` : '';
    const via = Actions.openUrl(
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e.destination)}${mode}`,
      'com.google.android.apps.maps',
    );
    return `Directions to ${e.destination}${e.mode ? ` (${e.mode})` : ''}${via ? '' : ' (browser)'}`;
  },
  async add_note(e) {
    const path = Actions.writeFile('notes.txt', `${new Date().toISOString()}\t${e.text}\n`, true);
    return `Note saved to ${path.split('/').slice(-1)[0]}`;
  },
  async unknown(e) {
    return `Not sure how to do that (${e.reason})`;
  },
};

export async function execute(p: Parsed): Promise<ActionResult> {
  try {
    return { ok: true, message: await handlers[p.intent](p.entities) };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}
