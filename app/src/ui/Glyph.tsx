import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { View } from 'react-native';
import type { GlyphName, Tone } from '../assistant/describe';
import { radii, tone as toneColor } from './theme';

export type UiGlyph = GlyphName | 'mic' | 'keyboard' | 'close' | 'chevron' | 'download' | 'check' | 'alert';

const IONICONS: Record<Exclude<UiGlyph, 'keyboard'>, keyof typeof Ionicons.glyphMap> = {
  timer: 'timer-outline',
  alarm: 'alarm-outline',
  calendar: 'calendar-outline',
  message: 'chatbubble',
  whatsapp: 'logo-whatsapp',
  call: 'call',
  youtube: 'logo-youtube',
  spotify: 'musical-notes',
  app: 'apps',
  flashlight: 'flashlight',
  volume: 'volume-high',
  settings: 'settings-outline',
  search: 'search',
  navigate: 'navigate',
  note: 'document-text-outline',
  unknown: 'help-circle-outline',
  mic: 'mic',
  close: 'close',
  chevron: 'chevron-down',
  download: 'download-outline',
  check: 'checkmark-circle',
  alert: 'alert-circle',
};

export function Glyph({ name, size, color }: { name: UiGlyph; size: number; color: string }) {
  if (name === 'keyboard') return <MaterialCommunityIcons name="keyboard-outline" size={size} color={color} />;
  return <Ionicons name={IONICONS[name]} size={size} color={color} />;
}

/** App-icon-like tile: the intent's tone as the fill, a white glyph on top. */
export function GlyphTile({ name, tone, size }: { name: GlyphName; tone: Tone; size: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.max(radii.tile, size * 0.26),
        backgroundColor: toneColor(tone),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Glyph name={name} size={size * 0.6} color="#FFFFFF" />
    </View>
  );
}
