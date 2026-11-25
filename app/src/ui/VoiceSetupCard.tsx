import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { languageName } from '../voice/locale';
import type { VoiceStatus } from '../voice/types';
import { Glyph, type UiGlyph } from './Glyph';
import { PanelShell } from './ResultPanel';
import { colors, type } from './theme';

type Copy = { glyph: UiGlyph; title: string; body: string; primary: { label: string; action: 'download' | 'settings' | 'type' | 'listen' }; secondary: boolean };

function copyFor(status: VoiceStatus, locale: string | null): Copy {
  switch (status) {
    case 'needs-download':
      return {
        glyph: 'download',
        title: 'Offline voice needs a one-time download',
        body: `TinyIntent only listens on this phone. Download the ${languageName(locale ?? 'en-US')} voice to talk to it. You can type in the meantime.`,
        primary: { label: 'Download', action: 'download' },
        secondary: true,
      };
    case 'denied':
      return {
        glyph: 'mic',
        title: 'Microphone access is off',
        body: 'Allow the microphone in Settings to talk to TinyIntent.',
        primary: { label: 'Open Settings', action: 'settings' },
        secondary: true,
      };
    case 'unavailable':
      return {
        glyph: 'alert',
        title: 'This phone can’t recognise speech offline',
        body: 'You can still type commands.',
        primary: { label: 'Type instead', action: 'type' },
        secondary: false,
      };
    default:
      return {
        glyph: 'mic',
        title: 'Offline voice is ready',
        body: 'Speech is recognised on this phone. Nothing is sent to the internet.',
        primary: { label: 'Start listening', action: 'listen' },
        secondary: true,
      };
  }
}

/** Shown instead of listening when on-device speech can't run yet. Never offers a network fallback. */
export function VoiceSetupCard({
  status,
  locale,
  top,
  reducedMotion,
  onDownload,
  onType,
  onListen,
  closing,
  onClosed,
}: {
  status: VoiceStatus;
  locale: string | null;
  top: number;
  reducedMotion: boolean;
  onDownload(): void;
  onType(): void;
  onListen(): void;
  closing: boolean;
  onClosed(): void;
}) {
  const c = copyFor(status, locale);
  const run = { download: onDownload, settings: () => Linking.openSettings(), type: onType, listen: onListen }[c.primary.action];
  return (
    <PanelShell top={top} reducedMotion={reducedMotion} closing={closing} onClosed={onClosed}>
      <View style={styles.icon}>
        <Glyph name={c.glyph} size={24} color={colors.purple} />
      </View>
      <Text style={[type.title, styles.title]} accessibilityLiveRegion="polite">
        {c.title}
      </Text>
      <Text style={[type.body, styles.body]}>{c.body}</Text>
      <View style={styles.actions}>
        {c.secondary && (
          <Pressable onPress={onType} accessibilityRole="button" style={styles.secondary}>
            <Text style={type.label}>Type instead</Text>
          </Pressable>
        )}
        <Pressable onPress={run} accessibilityRole="button" style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]}>
          <Text style={[type.label, { color: colors.bg }]}>{c.primary.label}</Text>
        </Pressable>
      </View>
    </PanelShell>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(166,140,255,0.14)',
  },
  title: { marginTop: 14 },
  body: { marginTop: 6, color: colors.text2 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 20 },
  primary: { minHeight: 48, paddingHorizontal: 20, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.purple },
  secondary: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
