import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { clock, type GlyphName, type Snippet } from '../assistant/describe';
import { Glyph, GlyphTile } from './Glyph';
import { colors, radii, tone as toneColor, type } from './theme';

/** The app-specific part of an answer: one layout per intent, in the card language of the panel. */
export function SnippetView({ snippet, settledAt, executed }: { snippet: Snippet; settledAt: number | null; executed: boolean }) {
  const l = snippet.layout;
  switch (l.kind) {
    case 'timer':
      return (
        <Card snippet={snippet}>
          <Countdown seconds={l.seconds} since={executed ? settledAt : null} />
          {!!l.label && <Text style={[type.caption, styles.gap4]}>{l.label}</Text>}
        </Card>
      );
    case 'alarm':
      return (
        <Card snippet={snippet}>
          <View style={styles.baseline}>
            <Text style={type.display} maxFontSizeMultiplier={1.2}>
              {l.time}
            </Text>
            <Text style={[type.title, { marginLeft: 6 }]}>{l.meridiem}</Text>
          </View>
          <Text style={[type.caption, styles.gap4]}>{[l.label, l.days ?? 'Once'].filter(Boolean).join(' · ')}</Text>
        </Card>
      );
    case 'reminder':
      return (
        <Card snippet={snippet}>
          <View style={styles.row}>
            <View style={[styles.checkCircle, { borderColor: colors.orange }]} />
            <View style={styles.flex}>
              <Text style={type.title}>{l.text}</Text>
              <Text style={[type.body, { color: colors.text2 }]}>{l.when}</Text>
            </View>
          </View>
        </Card>
      );
    case 'message':
      return (
        <Card snippet={snippet}>
          <Text style={type.title}>{l.contact}</Text>
          <View style={styles.bubble}>
            <Text style={[type.body, { color: '#FFFFFF' }]}>{l.text}</Text>
          </View>
          <Text style={[type.caption, styles.right]}>{l.via}</Text>
        </Card>
      );
    case 'call':
      return (
        <Card snippet={snippet}>
          <View style={styles.row}>
            <View style={[styles.avatar, { backgroundColor: 'rgba(242,123,176,0.18)' }]}>
              <Text style={[type.title, { color: colors.pink }]}>{l.initials}</Text>
            </View>
            <Text style={[type.title, styles.flex]}>{l.contact}</Text>
          </View>
        </Card>
      );
    case 'media':
      return <Feature glyph={snippet.glyph} snippet={snippet} title={l.query} caption={`${l.via} search`} />;
    case 'app':
      return <Feature glyph="app" snippet={snippet} title={l.name} caption="App" />;
    case 'setting':
      return <Feature glyph="settings" snippet={snippet} title={l.name} caption="Settings" />;
    case 'route':
      return <Feature glyph="navigate" snippet={snippet} title={l.destination} caption={l.mode ? `${l.mode} directions` : 'Directions'} />;
    case 'search':
      return <Feature glyph="search" snippet={snippet} title={l.query} caption="Google" />;
    case 'toggle':
      return (
        <Card snippet={snippet}>
          <View style={styles.row}>
            <View style={[styles.lamp, l.on ? { backgroundColor: colors.orange } : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.hairline }]}>
              <Glyph name="flashlight" size={28} color={l.on ? colors.bg : colors.text2} />
            </View>
            <Text style={[type.headline, styles.flex]}>{l.on ? 'On' : 'Off'}</Text>
          </View>
        </Card>
      );
    case 'volume': {
      const word = { up: 'Louder', down: 'Quieter', mute: 'Muted', unmute: 'Sound on', set: 'Media volume' }[l.action] ?? 'Changed';
      return (
        <Card snippet={snippet}>
          <View style={styles.row}>
            <Text style={[type.title, styles.flex]}>{word}</Text>
            {l.level != null && <Text style={type.title}>{l.level}%</Text>}
          </View>
          {l.level != null && (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${l.level}%`, backgroundColor: colors.purple }]} />
            </View>
          )}
        </Card>
      );
    }
    case 'note':
      return (
        <Card snippet={snippet}>
          <Text style={[type.body, { fontStyle: 'italic' }]}>“{l.text}”</Text>
          <Text style={[type.caption, styles.gap4]}>notes.txt</Text>
        </Card>
      );
    case 'unknown':
      return null;
  }
}

function Card({ snippet, children }: { snippet: Snippet; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <GlyphTile name={snippet.glyph} tone={snippet.tone} size={26} />
        <Text style={[type.label, styles.app]}>{snippet.app}</Text>
      </View>
      <View style={styles.body}>{children}</View>
    </View>
  );
}

/** Big tile + title: for answers that are "we opened X for Y". */
function Feature({ glyph, snippet, title, caption }: { glyph: GlyphName; snippet: Snippet; title: string; caption: string }) {
  return (
    <View style={[styles.card, styles.row]}>
      <GlyphTile name={glyph} tone={snippet.tone} size={56} />
      <View style={styles.flex}>
        <Text style={type.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={type.caption}>{caption}</Text>
      </View>
    </View>
  );
}

/** Counts down from the moment the timer was started in the Clock app (static on a dry run). */
function Countdown({ seconds, since }: { seconds: number; since: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (since == null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [since]);
  const left = since == null ? seconds : Math.max(0, seconds - Math.floor((now - since) / 1000));
  return (
    <View>
      <Text style={type.display} maxFontSizeMultiplier={1.2} accessibilityLabel={`${clock(left)} remaining`}>
        {clock(left)}
      </Text>
      <View style={[styles.track, styles.thin]}>
        <View style={[styles.fill, { width: `${(100 * left) / seconds}%`, backgroundColor: toneColor('orange') }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 16, padding: 16, borderRadius: radii.card, backgroundColor: colors.card },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  app: { color: colors.text2 },
  body: { marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
  baseline: { flexDirection: 'row', alignItems: 'baseline' },
  gap4: { marginTop: 4 },
  right: { alignSelf: 'flex-end', marginTop: 4 },
  checkCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2 },
  bubble: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    backgroundColor: colors.blue,
  },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  lamp: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, marginTop: 12, backgroundColor: colors.hairline, overflow: 'hidden' },
  thin: { height: 3, borderRadius: 1.5 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 4 },
});
