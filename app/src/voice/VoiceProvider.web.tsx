import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { SUGGESTIONS } from '../assistant/suggestions';
import type { Voice, VoiceStatus } from './types';

/**
 * Web preview stand-in for on-device speech: "hears" the example commands word by word.
 *   ?demo=listen                              freeze mid-sentence (for screenshots)
 *   ?voice=needs-download|unavailable|denied  start in a blocked state
 */

const VoiceContext = createContext<Voice | null>(null);
const param = (k: string) => new URLSearchParams(globalThis.location?.search ?? '').get(k);
const BLOCKED = new Set<VoiceStatus>(['needs-download', 'unavailable', 'denied']);

export function VoiceProvider({ children }: { localeOverride?: string | null; children: ReactNode }) {
  const forced = param('voice') as VoiceStatus | null;
  const [status, setStatus] = useState<VoiceStatus>(forced && BLOCKED.has(forced) ? forced : 'ready');
  const [partial, setPartial] = useState('');
  const [result, setResult] = useState<Voice['result']>(null);
  const level = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setInterval>[]>([]);
  const next = useRef(0);
  const ids = useRef(0);
  const heard = useRef('');

  const clear = () => {
    timers.current.forEach(clearInterval);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const finish = useCallback(
    (text: string) => {
      clear();
      level.set(withTiming(0, { duration: 200 }));
      setStatus('ready');
      ids.current += 1;
      setResult({ id: ids.current, text });
    },
    [level],
  );

  const start = useCallback(async () => {
    if (status !== 'ready') return false;
    const words = SUGGESTIONS[next.current++ % SUGGESTIONS.length].text.split(' ');
    const freezeAt = param('demo') === 'listen' ? 3 : Infinity;
    let shown = 0;
    heard.current = '';
    setPartial('');
    setStatus('listening');
    timers.current.push(
      setInterval(() => {
        level.set(withTiming(0.2 + Math.random() * 0.7, { duration: 90 }));
      }, 90),
      setInterval(() => {
        if (shown >= freezeAt) return;
        if (shown === words.length) return finish(heard.current);
        heard.current = words.slice(0, ++shown).join(' ');
        setPartial(heard.current);
      }, 260),
    );
    return true;
  }, [status, level, finish]);

  const voice = useMemo<Voice>(
    () => ({
      status,
      locale: 'en-IN',
      partial,
      level,
      result,
      start,
      stop: () => finish(heard.current),
      cancel: () => status === 'listening' && finish(''),
      speak: () => {},
      stopSpeaking: () => {},
      downloadPack: async () => setStatus('ready'),
    }),
    [status, partial, level, result, start, finish],
  );
  return <VoiceContext.Provider value={voice}>{children}</VoiceContext.Provider>;
}

export function useVoice(): Voice {
  const v = useContext(VoiceContext);
  if (!v) throw new Error('useVoice must be used inside <VoiceProvider>');
  return v;
}
