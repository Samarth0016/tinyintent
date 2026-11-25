import type { GlyphName, Tone } from './describe';

/** Example commands shown under "Search or Ask" (and replayed by the web voice mock). */
export const SUGGESTIONS: { text: string; glyph: GlyphName; tone: Tone }[] = [
  { text: 'set a timer for 2 minutes', glyph: 'timer', tone: 'orange' },
  { text: 'turn on the flashlight', glyph: 'flashlight', tone: 'purple' },
  { text: 'play lofi beats on youtube', glyph: 'youtube', tone: 'blue' },
  { text: 'text mom I am running late', glyph: 'message', tone: 'pink' },
  { text: 'remind me tomorrow at 9am to call the bank', glyph: 'calendar', tone: 'orange' },
  { text: 'set an alarm for 6:30 am', glyph: 'alarm', tone: 'orange' },
];
