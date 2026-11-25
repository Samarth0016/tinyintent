import type { TextStyle } from 'react-native';
import type { Tone } from '../assistant/describe';

/** Design tokens from docs/superpowers/specs/2026-11-25-siri-ui-design.md. Dark only. */
export const colors = {
  bg: '#050507',
  island: '#000000',
  panel: 'rgba(24,24,30,0.78)',
  card: 'rgba(255,255,255,0.05)',
  field: 'rgba(30,30,38,0.92)',
  hairline: 'rgba(255,255,255,0.08)',
  rim: 'rgba(255,255,255,0.16)',
  text: '#F4F4F6',
  text2: 'rgba(235,235,245,0.62)',
  text3: 'rgba(235,235,245,0.34)',
  pink: '#F27BB0',
  orange: '#F5A066',
  purple: '#A68CFF',
  blue: '#5B74F5',
  /** lighter blue for the orb: #5B74F5 vanishes when screen-blended over the dark sphere */
  blueGlow: '#7C93FF',
  ok: '#6FD68A',
  danger: '#FF7A85',
} as const;

const TONES: Record<Tone, string> = {
  orange: colors.orange,
  pink: colors.pink,
  purple: colors.purple,
  blue: colors.blue,
  neutral: colors.text3,
};

export const tone = (t: Tone): string => TONES[t];

export const type = {
  display: { fontSize: 56, lineHeight: 60, fontWeight: '300', fontVariant: ['tabular-nums'], color: colors.text },
  headline: { fontSize: 22, lineHeight: 28, fontWeight: '500', color: colors.text },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: colors.text },
  body: { fontSize: 15, lineHeight: 20, fontWeight: '400', color: colors.text },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '500', color: colors.text },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0.2, color: colors.text2 },
  mono: { fontSize: 12, lineHeight: 17, fontFamily: 'monospace', color: colors.text },
} satisfies Record<string, TextStyle>;

export const radii = { panel: 32, card: 20, field: 26, tile: 8, chip: 18 } as const;

/** Reanimated springs in duration/dampingRatio form (perceptual duration in ms). */
export const springs = {
  /** orb / field dropping out of the island: a hint of liquid overshoot */
  drop: { duration: 450, dampingRatio: 0.8 },
  /** result panel growing out of the island */
  expand: { duration: 400, dampingRatio: 0.9 },
  /** anything returning to rest, island width changes */
  settle: { duration: 400, dampingRatio: 1 },
} as const;

/** Bezier curves for motion without a finger on it (never ease-in on UI). */
export const curves = {
  out: [0.23, 1, 0.32, 1],
  inOut: [0.77, 0, 0.175, 1],
} as const;

export const durations = { fade: 180, press: 120, labelPulse: 1600, orbLoop: 12000, spinner: 1200 } as const;

export const theme = { colors, tone, type, radii, springs, curves, durations };
