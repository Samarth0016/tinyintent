import type { ContactMatch, CutoutRect } from './TinyIntentActionsModule';

/**
 * Web stand-in for the Android-only module, used by the Expo web preview. It performs no real actions;
 * it only returns plausible values so the UI can be designed in a browser.
 */
const files = new Map<string, string>();

const TinyIntentActionsWeb = {
  externalFilesDir: (): string => '/web',
  setTimer: (_seconds: number, _label: string | null, _skipUi: boolean): void => {},
  setAlarm: (_h: number, _m: number, _label: string | null, _days: number[] | null, _skipUi: boolean): void => {},
  insertCalendarEvent: (_title: string, _beginMs: number, _allDay: boolean): void => {},
  setTorch: (_on: boolean): void => {},
  launchApp: (name: string): string | null => name.replace(/\b\w/g, (c) => c.toUpperCase()),
  setVolume: (_action: string, level: number): number => (Number.isFinite(level) ? level : 50),
  openUrl: (_url: string, _packageName: string | null): string | null => null,
  openSettings: (_action: string): void => {},
  findContact: (name: string): ContactMatch | null => ({ name, number: '+910000000000' }),
  writeFile: (relativePath: string, content: string, append: boolean): string => {
    files.set(relativePath, (append ? (files.get(relativePath) ?? '') : '') + content);
    return `/web/${relativePath}`;
  },
  listFiles: (relativeDir: string): { name: string; size: number }[] =>
    relativeDir === 'models'
      ? ['Qwen3-0.6B-Q4_K_M.gguf', 'qwen2.5-0.5b-instruct-q4_k_m.gguf', 'qwen2.5-1.5b-instruct-q4_k_m.gguf'].map((name) => ({
          name,
          size: 0,
        }))
      : [],
  // `?cutout=a32` previews the Galaxy A32's teardrop notch in the browser.
  displayCutouts: (): CutoutRect[] =>
    /[?&]cutout=a32\b/.test(globalThis.location?.search ?? '') ? [{ x: 188, y: 0, width: 35, height: 30 }] : [],
};

export default TinyIntentActionsWeb;
