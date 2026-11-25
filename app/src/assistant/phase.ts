/** What the assistant screen is showing. Pure reducer; side effects live in the screen. */

export type Phase = 'idle' | 'listening' | 'typing' | 'thinking' | 'result' | 'voiceSetup';
export type AssistantState = { phase: Phase; requestId: number | null };
export type AssistantEvent =
  | { type: 'LISTEN' }
  | { type: 'VOICE_FINAL' }
  | { type: 'VOICE_EMPTY' }
  | { type: 'VOICE_BLOCKED' }
  | { type: 'TYPE' }
  | { type: 'SUBMIT' }
  | { type: 'REQUEST_STARTED'; id: number }
  | { type: 'REQUEST_SETTLED'; id: number }
  | { type: 'DISMISS' };

export const INITIAL: AssistantState = { phase: 'idle', requestId: null };

export function reduce(s: AssistantState, e: AssistantEvent): AssistantState {
  const to = (phase: Phase): AssistantState => (phase === s.phase ? s : { ...s, phase });
  switch (e.type) {
    case 'REQUEST_STARTED':
      return { phase: 'thinking', requestId: e.id };
    case 'REQUEST_SETTLED':
      return s.phase === 'thinking' && s.requestId === e.id ? to('result') : s;
    case 'DISMISS':
      return to('idle'); // also abandons a pending request; its late result is ignored above
  }
  if (s.phase === 'thinking') return s; // only the request can move us out of thinking
  switch (e.type) {
    case 'LISTEN':
      return to('listening');
    case 'VOICE_FINAL':
      return s.phase === 'listening' ? to('thinking') : s;
    case 'VOICE_EMPTY':
      return s.phase === 'listening' ? to('idle') : s;
    case 'VOICE_BLOCKED':
      return to('voiceSetup');
    case 'TYPE':
      return to('typing');
    case 'SUBMIT':
      return s.phase === 'typing' ? to('thinking') : s;
  }
}

export const consumesBack = (s: AssistantState) => s.phase !== 'idle';

/** True while the screen is still waiting for request `id` (so its result should be announced). */
export const awaiting = (s: AssistantState, id: number) => s.phase === 'thinking' && s.requestId === id;
