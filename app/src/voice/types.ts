import type { SharedValue } from 'react-native-reanimated';

/**
 * checking       - looking up on-device recognition support and installed languages
 * ready          - can start listening
 * listening      - a recognition session is running
 * needs-download - on-device recognition exists but no English pack is installed
 * unavailable    - this phone has no on-device recognizer (we never fall back to the network)
 * denied         - microphone permission refused
 */
export type VoiceStatus = 'checking' | 'ready' | 'listening' | 'needs-download' | 'unavailable' | 'denied';

export type Voice = {
  status: VoiceStatus;
  /** BCP 47 tag in use (or to download), e.g. en-IN. */
  locale: string | null;
  /** Live transcript of the current session. */
  partial: string;
  /** Input loudness 0..1, animated on the UI thread. */
  level: SharedValue<number>;
  /** Published when a session ends; `text === ''` means it ended without usable speech. */
  result: { id: number; text: string } | null;
  /** Starts listening; false when blocked (not ready, permission refused). */
  start(): Promise<boolean>;
  /** Finish now and publish what was heard. */
  stop(): void;
  /** Abort without a transcript (publishes an empty result). */
  cancel(): void;
  speak(text: string): void;
  stopSpeaking(): void;
  /** Ask Android to download the offline pack for `locale`. */
  downloadPack(): Promise<void>;
};
