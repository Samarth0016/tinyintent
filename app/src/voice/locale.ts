/** Which on-device speech locale to use. Prefers Indian English, falls back to US English. */

export type LocalePick = { status: 'ready' | 'needs-download'; locale: string };

const PREFERRED = ['en-IN', 'en-US'];
const NAMES: Record<string, string> = { 'en-in': 'English (India)', 'en-us': 'English (US)' };

export const normalizeLocale = (s: string) => s.replace(/_/g, '-').toLowerCase();

export function pickLocale(installed: string[], supported: string[], override: string | null): LocalePick {
  const candidates = override ? [override] : PREFERRED;
  const has = (list: string[], c: string) => list.some((x) => normalizeLocale(x) === normalizeLocale(c));
  const ready = candidates.find((c) => has(installed, c));
  if (ready) return { status: 'ready', locale: ready };
  const downloadable = candidates.find((c) => has(supported, c));
  return { status: 'needs-download', locale: downloadable ?? override ?? 'en-US' };
}

export const languageName = (locale: string) => NAMES[normalizeLocale(locale)] ?? locale;
