import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import Actions from '../../modules/tinyintent-actions';
import { describe, describeError, describeFailure, type Snippet } from '../assistant/describe';
import { below, islandFrame, type Rect } from '../assistant/island';
import { awaiting, consumesBack, INITIAL, reduce } from '../assistant/phase';
import { useEngine, type RequestState } from '../engine/EngineProvider';
import { useLatest } from '../engine/useLatest';
import { AskField } from '../ui/AskField';
import { Backdrop } from '../ui/Backdrop';
import { Glyph } from '../ui/Glyph';
import { haptic } from '../ui/haptics';
import { Island } from '../ui/Island';
import { Orb } from '../ui/Orb';
import { ResultPanel } from '../ui/ResultPanel';
import { StatusChip } from '../ui/StatusChip';
import { colors, springs, type } from '../ui/theme';
import { VoiceSetupCard } from '../ui/VoiceSetupCard';
import { useVoice } from '../voice/VoiceProvider';
import type { VoiceStatus } from '../voice/types';

const ORB = 76;
const BLOCKED: VoiceStatus[] = ['needs-download', 'unavailable', 'denied'];

function snippetFor(r: RequestState): Snippet | null {
  if (r.phase === 'error') return describeError(r.error ?? 'Unknown error');
  if (r.result && !r.result.parsed) return describeFailure(r.result.errors);
  if (r.result?.parsed) return describe(r.result.parsed, r.executed ? r.action : null);
  return null;
}

function cutouts(): Rect[] {
  try {
    return Actions.displayCutouts();
  } catch {
    return []; // older native build without displayCutouts()
  }
}

export default function Assistant() {
  const engine = useEngine();
  const voice = useVoice();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [s, dispatch] = useReducer(reduce, INITIAL);
  const phaseRef = useLatest(s.phase);

  const frame = useMemo(() => islandFrame(cutouts(), width), [width]);
  const orbTop = below(frame, 20);
  const textTop = orbTop + ORB + 24;

  // ---- voice ---------------------------------------------------------------------------------
  const startListening = useCallback(async () => {
    if (phaseRef.current === 'listening') return voice.stop(); // a second tap means "I'm done"
    voice.stopSpeaking();
    if (voice.status === 'ready') {
      if (await voice.start()) {
        dispatch({ type: 'LISTEN' });
        haptic('listen');
      } else dispatch({ type: 'VOICE_BLOCKED' }); // permission refused: the card explains
    } else if (voice.status === 'checking') {
      dispatch({ type: 'TYPE' });
    } else if (BLOCKED.includes(voice.status)) {
      dispatch({ type: 'VOICE_BLOCKED' });
    }
  }, [voice, phaseRef]);

  const openTyping = useCallback(() => {
    voice.cancel();
    voice.stopSpeaking();
    dispatch({ type: 'TYPE' });
  }, [voice]);

  const onOrbPress = useCallback(() => {
    if (phaseRef.current === 'listening') voice.stop();
    else startListening();
  }, [voice, startListening, phaseRef]);

  // Launch = invoke: listen straight away, unless a deep link is driving the app.
  const launched = useRef(false);

  // Web preview only: ?demo=idle|type|ask[&q=...] pins a state for screenshots (?demo=listen and
  // ?voice=... are handled by the web voice mock, ?slow=1 by the web model stand-in).
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const q = new URLSearchParams(globalThis.location?.search ?? '');
    const demo = q.get('demo');
    if (!demo || demo === 'listen') return;
    launched.current = true;
    if (demo === 'type') dispatch({ type: 'TYPE' });
    if (demo === 'ask') engine.ask(q.get('q') ?? 'set a timer for 2 minutes', 'typed');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [checkTimedOut, setCheckTimedOut] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setCheckTimedOut(true), 1500);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (launched.current || engine.launchedByLink === null) return;
    if (engine.launchedByLink) {
      launched.current = true;
      return;
    }
    if (voice.status === 'checking' && !checkTimedOut) return;
    launched.current = true;
    startListening();
  }, [engine.launchedByLink, voice.status, checkTimedOut, startListening]);

  // A finished voice session either becomes a request or quietly returns to idle.
  const seenResult = useRef(voice.result?.id ?? null);
  useEffect(() => {
    const r = voice.result;
    if (!r || r.id === seenResult.current) return;
    seenResult.current = r.id;
    if (phaseRef.current !== 'listening') return;
    if (r.text) {
      dispatch({ type: 'VOICE_FINAL' });
      engine.ask(r.text, 'voice');
    } else if (BLOCKED.includes(voice.status)) dispatch({ type: 'VOICE_BLOCKED' });
    else dispatch({ type: 'VOICE_EMPTY' });
  }, [voice.result, voice.status, engine, phaseRef]);

  // ---- requests (voice, typed, or tinyintent://parse links) -------------------------------------
  const startedId = useRef<number | null>(null);
  const settledId = useRef<number | null>(null);
  const onSettled = useLatest((r: RequestState) => {
    const sn = snippetFor(r);
    haptic(sn?.status.ok ? 'success' : 'error');
    if (sn && r.source === 'voice') voice.speak(sn.spoken);
  });
  const req = engine.request;
  const stateRef = useLatest(s);
  useEffect(() => {
    if (!req) return;
    let justStarted = false;
    if (req.id !== startedId.current) {
      startedId.current = req.id;
      justStarted = true;
      if (phaseRef.current === 'listening') voice.cancel();
      dispatch({ type: 'REQUEST_STARTED', id: req.id });
    }
    if (req.phase !== 'thinking' && settledId.current !== req.id) {
      settledId.current = req.id;
      // Only announce (haptic + speech) if the user is still waiting: Back while thinking abandons it.
      const waiting = justStarted || awaiting(stateRef.current, req.id);
      dispatch({ type: 'REQUEST_SETTLED', id: req.id });
      if (waiting) onSettled.current(req);
    }
  }, [req, voice, phaseRef, onSettled, stateRef]);

  const snippet = useMemo(() => (req ? snippetFor(req) : null), [req]);
  const dismiss = useCallback(() => {
    voice.stopSpeaking();
    dispatch({ type: 'DISMISS' });
  }, [voice]);

  // Panels (answer / voice setup) animate back into the island before the phase changes.
  const panelKey = s.phase === 'result' && req ? `result-${req.id}` : s.phase === 'voiceSetup' ? 'setup' : null;
  const [closingKey, setClosingKey] = useState<string | null>(null);
  const afterClose = useRef<(() => void) | null>(null);
  const closePanel = useCallback(
    (then?: () => void) => {
      if (!panelKey) return then?.();
      afterClose.current = then ?? null;
      setClosingKey(panelKey);
    },
    [panelKey],
  );
  const dismissRef = useLatest(dismiss);
  const onPanelClosed = useCallback(() => {
    const then = afterClose.current;
    afterClose.current = null;
    setClosingKey(null);
    (then ?? dismissRef.current)();
  }, [dismissRef]);
  const closing = panelKey !== null && closingKey === panelKey;

  const submit = useCallback(
    (text: string) => {
      dispatch({ type: 'SUBMIT' });
      engine.ask(text, 'typed');
    },
    [engine],
  );

  // The honest caption: long waits are the phone working, not the network.
  const [slowFor, setSlowFor] = useState<number | null>(null);
  useEffect(() => {
    if (s.phase !== 'thinking') return;
    const id = setTimeout(() => setSlowFor(s.requestId), 4000);
    return () => clearTimeout(id);
  }, [s.phase, s.requestId]);
  const slow = s.phase === 'thinking' && slowFor === s.requestId;

  // ---- system back -------------------------------------------------------------------------
  const reqRef = useLatest(req);
  const closePanelRef = useLatest(() => closePanel());
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        const st = stateRef.current;
        if (!consumesBack(st)) return false;
        if (st.phase === 'result' || st.phase === 'voiceSetup') {
          closePanelRef.current();
          return true;
        }
        if (st.phase === 'thinking') {
          // Abandon the pending command: its parse still finishes (and logs), but the action never runs.
          // Scripted tinyintent:// runs keep their action so scripts/ti.sh still sees it.
          const pending = reqRef.current;
          if (pending && pending.id === st.requestId && pending.source !== 'link') engine.discard(pending.id);
        }
        voice.cancel();
        dismissRef.current();
        return true;
      });
      return () => sub.remove();
    }, [voice, stateRef, engine, dismissRef, closePanelRef, reqRef]),
  );

  // ---- motion --------------------------------------------------------------------------------
  // The orb's clock costs UI-thread frames: stop it when this screen is covered (Developer screen) or
  // while an eval/bench is measuring tok/s.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const orbAnimates = focused && engine.busy !== 'eval' && engine.busy !== 'bench';
  const orbOut = s.phase === 'idle' || s.phase === 'listening';
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(reduced ? withTiming(orbOut ? 1 : 0, { duration: 180 }) : withSpring(orbOut ? 1 : 0, springs.drop));
  }, [orbOut, reduced, p]);
  const dx = frame.x + frame.width / 2 - width / 2;
  const dy = frame.y + frame.height / 2 - (orbTop + ORB / 2);
  const orbStyle = useAnimatedStyle(() => {
    const q = p.get();
    return {
      opacity: Math.min(1, q * 1.6),
      transform: reduced ? [] : [{ translateX: (1 - q) * dx }, { translateY: (1 - q) * dy }, { scale: 0.45 + 0.55 * q }],
    };
  });

  const swipe = Gesture.Pan()
    .activeOffsetY(20)
    .failOffsetX([-30, 30])
    .enabled(s.phase !== 'thinking' && s.phase !== 'typing')
    .onEnd((e) => {
      if (e.translationY > 60 || e.velocityY > 600) scheduleOnRN(openTyping);
    });

  const onBackgroundPress = () => {
    if (s.phase === 'idle') startListening();
    else if (s.phase === 'result' || s.phase === 'voiceSetup') closePanel();
    else if (s.phase !== 'thinking') {
      voice.cancel();
      dismiss();
    }
  };
  const listenFromPanel = useCallback(() => closePanel(startListening), [closePanel, startListening]);
  const typeFromPanel = useCallback(() => closePanel(openTyping), [closePanel, openTyping]);

  const islandState = s.phase === 'thinking' ? 'thinking' : s.phase === 'idle' || s.phase === 'typing' ? 'hidden' : 'active';
  const showDock = s.phase !== 'typing';
  const thinking = s.phase === 'thinking';

  return (
    <GestureDetector gesture={swipe}>
      <View style={styles.root}>
        <StatusBar hidden style="light" />
        <Backdrop />
        <Pressable style={StyleSheet.absoluteFill} onPress={onBackgroundPress} accessible={false} />

        <Island frame={frame} state={islandState} reducedMotion={reduced} />

        <Animated.View style={[styles.orb, { top: orbTop, left: (width - ORB) / 2 }, orbStyle]} pointerEvents={orbOut ? 'auto' : 'none'}>
          <Pressable
            onPress={onOrbPress}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={s.phase === 'listening' ? 'Stop listening' : 'Start listening'}
          >
            <Orb size={ORB} level={voice.level} mode={!orbAnimates || !orbOut ? 'hidden' : s.phase === 'listening' ? 'listening' : 'rest'} reducedMotion={reduced} />
          </Pressable>
        </Animated.View>

        {s.phase === 'listening' && (
          <Text style={[type.headline, styles.center, { top: textTop }, !voice.partial && { color: colors.text2 }]} accessibilityLiveRegion="polite">
            {voice.partial || 'Listening…'}
          </Text>
        )}
        {s.phase === 'idle' && (
          <View style={[styles.center, { top: textTop }]} pointerEvents="none">
            <Text style={[type.label, styles.centerText, { color: colors.text2 }]}>Tap the orb to speak</Text>
            <Text style={[type.caption, styles.centerText, { color: colors.text2, marginTop: 4 }]}>Swipe down to type</Text>
          </View>
        )}
        {s.phase === 'thinking' && (
          <View style={[styles.center, { top: below(frame, 28) }]} pointerEvents="none">
            {!!req?.text && <Text style={[type.body, styles.centerText, { color: colors.text2 }]}>“{req.text}”</Text>}
            {slow && (
              <Text style={[type.caption, styles.centerText, { color: colors.text2, marginTop: 10 }]}>Running on this phone · no internet</Text>
            )}
          </View>
        )}

        {s.phase === 'result' && req && snippet && (
          <ResultPanel
            key={req.id}
            request={req}
            snippet={snippet}
            top={below(frame, 12)}
            closing={closing}
            onClosed={onPanelClosed}
            reducedMotion={reduced}
          />
        )}
        {s.phase === 'voiceSetup' && (
          <VoiceSetupCard
            status={voice.status}
            locale={voice.locale}
            top={below(frame, 12)}
            reducedMotion={reduced}
            onDownload={voice.downloadPack}
            onType={typeFromPanel}
            onListen={listenFromPanel}
            closing={closing}
            onClosed={onPanelClosed}
          />
        )}

        {s.phase === 'typing' && <AskField top={below(frame, 14)} level={voice.level} reducedMotion={reduced} onSubmit={submit} onMic={startListening} />}

        {showDock && (
          <View style={[styles.dock, { bottom: insets.bottom + 12 }]} pointerEvents="box-none">
            <Pressable
              onPress={listenFromPanel}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={s.phase === 'listening' ? 'Stop listening' : 'Speak a command'}
              accessibilityState={{ disabled: thinking }}
              style={[styles.round, thinking && styles.disabled]}
              disabled={thinking}
            >
              <Glyph name="mic" size={20} color={colors.text2} />
            </Pressable>
            <StatusChip onPress={() => router.push('/developer')} />
            <Pressable
              onPress={typeFromPanel}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Type a command"
              accessibilityState={{ disabled: thinking }}
              style={[styles.round, thinking && styles.disabled]}
              disabled={thinking}
            >
              <Glyph name="keyboard" size={20} color={colors.text2} />
            </Pressable>
          </View>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  orb: { position: 'absolute', width: ORB, height: ORB },
  center: { position: 'absolute', left: 24, right: 24, textAlign: 'center' },
  centerText: { textAlign: 'center' },
  disabled: { opacity: 0.38 },
  dock: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.hairline,
  },
});
