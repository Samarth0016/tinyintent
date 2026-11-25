import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule as SR, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useLatest } from '../engine/useLatest';
import { pickLocale } from './locale';
import type { Voice, VoiceStatus } from './types';

/**
 * On-device speech for the assistant. Audio never leaves the phone: every session starts with
 * `requiresOnDeviceRecognition: true`, and when no offline recognizer/pack exists we report it instead
 * of falling back to Google's servers. Logs use the `[voice]` prefix (never `[tinyintent]`).
 */

const ON_DEVICE_SERVICE = 'com.google.android.as';
const QUIET_ERRORS = new Set(['no-speech', 'speech-timeout', 'aborted']);

const VoiceContext = createContext<Voice | null>(null);

async function locales(): Promise<{ installed: string[]; supported: string[] }> {
  for (const opts of [{ androidRecognitionServicePackage: ON_DEVICE_SERVICE }, {}]) {
    try {
      const r = await SR.getSupportedLocales(opts);
      return { installed: r.installedLocales, supported: r.locales };
    } catch (e) {
      console.log(`[voice] getSupportedLocales ${JSON.stringify(opts)} failed: ${String(e)}`);
    }
  }
  return { installed: [], supported: [] };
}

export function VoiceProvider({ localeOverride = null, children }: { localeOverride?: string | null; children: ReactNode }) {
  const [status, setStatus] = useState<VoiceStatus>(() =>
    SR.isRecognitionAvailable() && SR.supportsOnDeviceRecognition() ? 'checking' : 'unavailable',
  );
  const [locale, setLocale] = useState<string | null>(null);
  const [partial, setPartial] = useState('');
  const [result, setResult] = useState<Voice['result']>(null);
  const level = useSharedValue(0);
  const statusRef = useLatest(status);
  const finalText = useRef('');
  const lastPartial = useRef('');
  const cancelled = useRef(false);
  const blocked = useRef<VoiceStatus | null>(null);
  const resultId = useRef(0);

  const check = useCallback(async () => {
    if (statusRef.current === 'listening' || statusRef.current === 'unavailable') return;
    try {
      // A session may have started while we were awaiting: never overwrite 'listening'.
      const settle = (next: VoiceStatus) => setStatus((cur) => (cur === 'listening' ? cur : next));
      const perm = await SR.getPermissionsAsync();
      if (!perm.granted && !perm.canAskAgain) {
        settle('denied');
        return;
      }
      const { installed, supported } = await locales();
      const pick = pickLocale(installed, supported, localeOverride);
      console.log(`[voice] locales installed=${installed.join(',')} pick=${pick.locale} ${pick.status}`);
      setLocale(pick.locale);
      settle(pick.status);
    } catch (e) {
      console.log(`[voice] check failed: ${String(e)}`);
      setStatus((cur) => (cur === 'listening' ? cur : 'unavailable'));
    }
  }, [localeOverride, statusRef]);

  useEffect(() => {
    void Promise.resolve().then(check);
    // The pack download and the permission screen both return through the system UI.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [check]);

  // Android 13 downloads the pack in the background without returning through our UI: keep checking.
  useEffect(() => {
    if (status !== 'needs-download') return;
    const id = setInterval(() => void check(), 3000);
    return () => clearInterval(id);
  }, [status, check]);

  useSpeechRecognitionEvent('start', () => setStatus('listening'));
  useSpeechRecognitionEvent('result', (ev) => {
    const t = ev.results[0]?.transcript ?? '';
    lastPartial.current = t;
    setPartial(t);
    if (ev.isFinal) finalText.current = t;
  });
  useSpeechRecognitionEvent('volumechange', (ev) => {
    level.set(withTiming(Math.min(1, Math.max(0, ev.value / 10)), { duration: 90 }));
  });
  useSpeechRecognitionEvent('error', (ev) => {
    if (ev.error === 'language-not-supported') blocked.current = 'needs-download';
    else if (ev.error === 'not-allowed') blocked.current = 'denied';
    else if (ev.error === 'service-not-allowed') blocked.current = 'unavailable';
    else if (!QUIET_ERRORS.has(ev.error)) console.log(`[voice] error ${ev.error} ${ev.message}`);
  });
  useSpeechRecognitionEvent('end', () => {
    level.set(withTiming(0, { duration: 200 }));
    const text = cancelled.current ? '' : (finalText.current || lastPartial.current).trim();
    setStatus(blocked.current ?? 'ready');
    blocked.current = null;
    cancelled.current = false;
    resultId.current += 1;
    setResult({ id: resultId.current, text });
  });

  const start = useCallback(async () => {
    if (statusRef.current !== 'ready' || !locale) return false;
    Speech.stop();
    const perm = await SR.requestPermissionsAsync();
    if (!perm.granted) {
      setStatus('denied');
      return false;
    }
    finalText.current = '';
    lastPartial.current = '';
    cancelled.current = false;
    setPartial('');
    SR.start({
      lang: locale,
      interimResults: true,
      continuous: false,
      requiresOnDeviceRecognition: true,
      addsPunctuation: false,
      maxAlternatives: 1,
      volumeChangeEventOptions: { enabled: true, intervalMillis: 60 },
    });
    setStatus('listening');
    return true;
  }, [locale, statusRef]);

  const stop = useCallback(() => SR.stop(), []);
  const cancel = useCallback(() => {
    if (statusRef.current !== 'listening') return;
    cancelled.current = true;
    SR.abort();
  }, [statusRef]);
  const speak = useCallback(
    (text: string) => {
      Speech.stop();
      Speech.speak(text, { language: locale ?? 'en-IN' });
    },
    [locale],
  );
  const stopSpeaking = useCallback(() => {
    Speech.stop();
  }, []);
  const downloadPack = useCallback(async () => {
    if (!locale) return;
    try {
      const r = await SR.androidTriggerOfflineModelDownload({ locale });
      console.log(`[voice] download ${locale} -> ${r.status}`);
      if (r.status === 'download_success') await check();
    } catch (e) {
      console.log(`[voice] download failed: ${String(e)}`);
    }
  }, [locale, check]);

  const voice = useMemo<Voice>(
    () => ({ status, locale, partial, level, result, start, stop, cancel, speak, stopSpeaking, downloadPack }),
    [status, locale, partial, level, result, start, stop, cancel, speak, stopSpeaking, downloadPack],
  );
  return <VoiceContext.Provider value={voice}>{children}</VoiceContext.Provider>;
}

export function useVoice(): Voice {
  const v = useContext(VoiceContext);
  if (!v) throw new Error('useVoice must be used inside <VoiceProvider>');
  return v;
}
