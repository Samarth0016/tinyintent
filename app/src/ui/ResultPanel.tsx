import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Snippet } from '../assistant/describe';
import type { RequestState } from '../engine/EngineProvider';
import { timingLine } from '../engine/timing';
import { Glyph } from './Glyph';
import { SnippetView } from './Snippet';
import { colors, curves, radii, springs, type } from './theme';

const EXIT_MS = 220;
const EASE_OUT = Easing.bezier(...curves.out);

/**
 * The dark translucent panel that grows out of the island and goes back into it. `closing` (tap outside,
 * Back, mic/keyboard) plays the reverse of the grow; a swipe up flings it away with the finger's velocity.
 * Either way `onClosed` fires once the motion has finished. Shared by results and the voice-setup card.
 */
export function PanelShell({
  top,
  reducedMotion,
  closing,
  onClosed,
  children,
}: {
  top: number;
  reducedMotion: boolean;
  closing: boolean;
  onClosed(): void;
  children: ReactNode;
}) {
  const p = useSharedValue(0);
  const drag = useSharedValue(0);

  useEffect(() => {
    if (closing) {
      p.set(
        withTiming(0, { duration: reducedMotion ? 180 : EXIT_MS, easing: EASE_OUT }, (done) => {
          if (done) scheduleOnRN(onClosed);
        }),
      );
    } else {
      p.set(reducedMotion ? withTiming(1, { duration: 180 }) : withSpring(1, springs.expand));
    }
  }, [closing, p, reducedMotion, onClosed]);

  const swipe = Gesture.Pan()
    .enabled(!closing)
    .activeOffsetY(-15)
    .failOffsetY(15)
    .onUpdate((e) => {
      drag.set(Math.min(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY < -60 || e.velocityY < -600) {
        drag.set(
          withSpring(-360, { duration: 300, dampingRatio: 1, overshootClamping: true, velocity: e.velocityY }, (done) => {
            if (done) scheduleOnRN(onClosed);
          }),
        );
      } else {
        drag.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: e.velocityY }));
      }
    });

  const style = useAnimatedStyle(() => {
    const q = p.get();
    const d = drag.get();
    return {
      opacity: Math.max(0, Math.min(q, 1 + d / 320)),
      transform: reducedMotion ? [{ translateY: d }] : [{ translateY: d + (1 - q) * -16 }, { scale: 0.6 + 0.4 * q }],
    };
  });

  return (
    <GestureDetector gesture={swipe}>
      <Animated.View style={[styles.panel, { top }, style]} pointerEvents={closing ? 'none' : 'auto'}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

export function ResultPanel({
  request,
  snippet,
  top,
  closing,
  onClosed,
  reducedMotion,
}: {
  request: RequestState;
  snippet: Snippet;
  top: number;
  closing: boolean;
  onClosed(): void;
  reducedMotion: boolean;
}) {
  const [details, setDetails] = useState(false);
  const r = request.result;
  const reason = snippet.layout.kind === 'unknown' ? snippet.layout.reason : null;
  return (
    <PanelShell top={top} reducedMotion={reducedMotion} closing={closing} onClosed={onClosed}>
      <Text style={type.caption} numberOfLines={2}>
        “{request.text}”
      </Text>
      <Text style={[type.headline, styles.spoken]} accessibilityLiveRegion="polite">
        {snippet.spoken}
      </Text>
      {reason ? (
        <Text style={[type.body, styles.reason]}>{reason}</Text>
      ) : (
        <SnippetView snippet={snippet} settledAt={request.settledAt} executed={request.executed} />
      )}
      <View style={styles.footer}>
        {!!snippet.status.text && (
          <>
            <Glyph name={snippet.status.ok ? 'check' : 'alert'} size={16} color={snippet.status.ok ? colors.ok : colors.danger} />
            <Text style={[type.caption, styles.status]} numberOfLines={2}>
              {snippet.status.text}
            </Text>
          </>
        )}
        <Pressable
          onPress={() => setDetails((d) => !d)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ expanded: details }}
          accessibilityLabel="Details"
          style={styles.detailsButton}
        >
          <Text style={[type.label, { color: colors.text2 }]}>Details</Text>
          <View style={{ transform: [{ rotate: details ? '180deg' : '0deg' }] }}>
            <Glyph name="chevron" size={14} color={colors.text2} />
          </View>
        </Pressable>
      </View>
      {details && (
        <View style={styles.details}>
          {r && (
            <Text style={type.mono} selectable>
              {r.parsed ? JSON.stringify(r.parsed, null, 2) : r.text}
            </Text>
          )}
          {!!snippet.receipt && <Text style={[type.caption, styles.gap8]}>{snippet.receipt}</Text>}
          {r && <Text style={[type.caption, styles.gap8]}>{timingLine(r)}</Text>}
        </View>
      )}
    </PanelShell>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 10,
    right: 10,
    padding: 20,
    borderRadius: radii.panel,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.hairline,
    transformOrigin: 'top',
  },
  spoken: { marginTop: 6 },
  reason: { marginTop: 10, color: colors.text2 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 14, minHeight: 32 },
  status: { flex: 1 },
  detailsButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingLeft: 8 },
  details: { marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.35)' },
  gap8: { marginTop: 8 },
});
