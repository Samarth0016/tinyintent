import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clock,
  dayList,
  describe,
  describeError,
  describeFailure,
  durationWords,
  time12,
} from '../src/assistant/describe.ts';

// Wednesday 25 Nov 2026, 10:00 local time
const now = new Date(2026, 10, 25, 10, 0);
const done = { ok: true, message: 'x' };
const d = (intent: string, entities: Record<string, unknown>, action: { ok: boolean; message: string } | null = done) =>
  describe({ intent, entities }, action, now);

test('durationWords', () => {
  assert.equal(durationWords(120), '2 minutes');
  assert.equal(durationWords(60), '1 minute');
  assert.equal(durationWords(90), '1 minute 30 seconds');
  assert.equal(durationWords(3600), '1 hour');
  assert.equal(durationWords(5400), '1 hour 30 minutes');
  assert.equal(durationWords(45), '45 seconds');
});

test('clock', () => {
  assert.equal(clock(120), '2:00');
  assert.equal(clock(45), '0:45');
  assert.equal(clock(5400), '1:30:00');
  assert.equal(clock(86400), '24:00:00');
});

test('time12', () => {
  assert.deepEqual(time12('07:30'), { time: '7:30', meridiem: 'AM' });
  assert.deepEqual(time12('00:05'), { time: '12:05', meridiem: 'AM' });
  assert.deepEqual(time12('12:00'), { time: '12:00', meridiem: 'PM' });
  assert.deepEqual(time12('23:45'), { time: '11:45', meridiem: 'PM' });
});

test('dayList', () => {
  assert.equal(dayList(['mon', 'tue', 'wed', 'thu', 'fri']), 'Weekdays');
  assert.equal(dayList(['sat', 'sun']), 'Weekends');
  assert.equal(dayList(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']), 'Every day');
  assert.equal(dayList(['wed', 'mon']), 'Mon, Wed');
});

test('timer', () => {
  const s = d('set_timer', { duration_seconds: 120 });
  assert.equal(s.spoken, 'Timer set for 2 minutes.');
  assert.equal(s.tone, 'orange');
  assert.equal(s.app, 'Clock');
  assert.equal(s.glyph, 'timer');
  assert.deepEqual(s.layout, { kind: 'timer', seconds: 120, label: null });
});

test('alarm', () => {
  assert.equal(d('set_alarm', { time: '07:30' }).spoken, 'Alarm set for 7:30 AM.');
  const s = d('set_alarm', { time: '07:30', days: ['mon', 'tue', 'wed', 'thu', 'fri'] });
  assert.equal(s.spoken, 'Alarm set for 7:30 AM on weekdays.');
  assert.deepEqual(s.layout, { kind: 'alarm', time: '7:30', meridiem: 'AM', label: null, days: 'Weekdays' });
});

test('reminder', () => {
  const s = d('create_reminder', { text: 'call the bank', date: 'tomorrow', time: '09:00' });
  assert.equal(s.spoken, 'Reminder ready for tomorrow at 9:00 AM. Save it in Calendar.');
  assert.deepEqual(s.layout, { kind: 'reminder', text: 'call the bank', when: 'Tomorrow, 9:00 AM' });
  assert.equal(s.app, 'Calendar');
  const fri = d('create_reminder', { text: 'pay rent', date: 'friday' });
  assert.equal(fri.layout.kind === 'reminder' && fri.layout.when, 'Friday');
  assert.equal(fri.spoken, 'Reminder ready for Friday. Save it in Calendar.');
  const xmas = d('create_reminder', { text: 'gifts', date: '12-25', time: '18:00' });
  assert.equal(xmas.layout.kind === 'reminder' && xmas.layout.when, 'Fri 25 Dec, 6:00 PM');
  const soon = d('create_reminder', { text: 'tea', after_seconds: 1800 });
  assert.equal(soon.layout.kind === 'reminder' && soon.layout.when, 'Today, 10:30 AM');
});

test('message', () => {
  const wa = d('send_message', { contact: 'Mom', text: 'running late', app: 'whatsapp' });
  assert.equal(wa.spoken, 'Here’s your message to Mom.');
  assert.deepEqual(wa.layout, { kind: 'message', contact: 'Mom', text: 'running late', via: 'WhatsApp' });
  assert.equal(wa.app, 'WhatsApp');
  assert.equal(wa.glyph, 'whatsapp');
  assert.equal(wa.tone, 'pink');
  const sms = d('send_message', { contact: 'Mom', text: 'hi' });
  assert.equal(sms.layout.kind === 'message' && sms.layout.via, 'SMS');
  assert.equal(sms.app, 'Messages');
  const long = 'a'.repeat(100);
  const l = d('send_message', { contact: 'Mom', text: long });
  assert.equal(l.layout.kind === 'message' && l.layout.text, long);
});

test('call', () => {
  const s = d('call_contact', { contact: 'Ravi Kumar' });
  assert.equal(s.spoken, 'Ready to call Ravi Kumar.');
  assert.deepEqual(s.layout, { kind: 'call', contact: 'Ravi Kumar', initials: 'RK' });
  const m = d('call_contact', { contact: 'Mom' });
  assert.equal(m.layout.kind === 'call' && m.layout.initials, 'M');
});

test('media', () => {
  const s = d('play_media', { query: 'lofi beats' });
  assert.equal(s.spoken, 'Searching YouTube for lofi beats.');
  assert.deepEqual(s.layout, { kind: 'media', query: 'lofi beats', via: 'YouTube' });
  assert.equal(s.tone, 'blue');
  const sp = d('play_media', { query: 'jazz', app: 'spotify' });
  assert.equal(sp.layout.kind === 'media' && sp.layout.via, 'Spotify');
  assert.equal(sp.spoken, 'Searching Spotify for jazz.');
});

test('open app', () => {
  const s = d('open_app', { app: 'whatsapp' }, { ok: true, message: 'Opened WhatsApp' });
  assert.deepEqual(s.layout, { kind: 'app', name: 'WhatsApp' });
  assert.equal(s.spoken, 'Opening WhatsApp.');
  const dry = d('open_app', { app: 'whatsapp' }, null);
  assert.equal(dry.layout.kind === 'app' && dry.layout.name, 'Whatsapp');
});

test('flashlight', () => {
  const s = d('flashlight', { state: 'on' });
  assert.equal(s.spoken, 'Flashlight on.');
  assert.deepEqual(s.layout, { kind: 'toggle', label: 'Flashlight', on: true });
  assert.equal(s.tone, 'purple');
  assert.equal(d('flashlight', { state: 'off' }).spoken, 'Flashlight off.');
});

test('volume', () => {
  assert.equal(d('set_volume', { action: 'up' }).spoken, 'Volume up.');
  assert.equal(d('set_volume', { action: 'down' }).spoken, 'Volume down.');
  assert.equal(d('set_volume', { action: 'mute' }).spoken, 'Muted.');
  assert.equal(d('set_volume', { action: 'unmute' }).spoken, 'Unmuted.');
  const set = d('set_volume', { action: 'set', level: 40 });
  assert.equal(set.spoken, 'Volume set to 40%.');
  assert.deepEqual(set.layout, { kind: 'volume', action: 'set', level: 40 });
  const up = d('set_volume', { action: 'up' }, { ok: true, message: 'Media volume up -> 60%' });
  assert.equal(up.layout.kind === 'volume' && up.layout.level, 60);
  const dry = d('set_volume', { action: 'up' }, null);
  assert.equal(dry.layout.kind === 'volume' && dry.layout.level, null);
});

test('settings', () => {
  assert.equal(d('open_setting', { setting: 'wifi' }).spoken, 'Opening Wi-Fi settings.');
  const name = (setting: string) => {
    const l = d('open_setting', { setting }).layout;
    return l.kind === 'setting' ? l.name : null;
  };
  assert.equal(name('bluetooth'), 'Bluetooth');
  assert.equal(name('airplane_mode'), 'Airplane mode');
  assert.equal(name('mobile_data'), 'Mobile data');
  assert.equal(name('battery'), 'Battery');
});

test('search, navigate, note, unknown', () => {
  assert.equal(d('web_search', { query: 'weather in Pune' }).spoken, 'Searching the web for weather in Pune.');
  const nav = d('navigate', { destination: 'Pune station', mode: 'bicycling' });
  assert.equal(nav.spoken, 'Getting directions to Pune Station.');
  assert.deepEqual(nav.layout, { kind: 'route', destination: 'Pune Station', mode: 'Cycling' });
  const walk = d('navigate', { destination: 'park', mode: 'walking' });
  assert.equal(walk.layout.kind === 'route' && walk.layout.mode, 'Walking');
  const any = d('navigate', { destination: 'park' });
  assert.equal(any.layout.kind === 'route' && any.layout.mode, null);
  assert.equal(d('add_note', { text: 'buy milk' }).spoken, 'Saved to your notes.');
  const u = d('unknown', { reason: 'chit-chat' });
  assert.equal(u.spoken, 'Sorry, I can’t help with that yet.');
  assert.equal(u.tone, 'neutral');
  assert.deepEqual(u.layout, { kind: 'unknown', reason: 'I do phone actions, like timers, messages and directions.' });
});

test('unknown reasons become sentences', () => {
  const reason = (r: string) => {
    const l = d('unknown', { reason: r }).layout;
    return l.kind === 'unknown' ? l.reason : null;
  };
  assert.equal(reason('unsupported task'), 'I can’t do that on this phone yet.');
  assert.equal(reason('payments are not supported'), 'I can’t do that on this phone yet.');
  assert.equal(reason('missing info'), 'Tell me who or when, and try again.');
  assert.equal(reason('gibberish'), 'Try saying it another way.');
});

test('the research schema’s reason enum: missing info shows how to say the whole command', () => {
  const both = (r: string) => {
    const s = d('unknown', { reason: r });
    return [s.spoken, s.layout.kind === 'unknown' ? s.layout.reason : null];
  };
  assert.deepEqual(both('missing duration'), ['I need a little more to do that.', 'Say how long, like “set a timer for 5 minutes”.']);
  assert.deepEqual(both('missing time'), ['I need a little more to do that.', 'Say a time, like “wake me up at 7 am”.']);
  assert.deepEqual(both('missing text'), ['I need a little more to do that.', 'Say the message too, like “text Mom I’m on my way”.']);
  assert.deepEqual(both('missing contact'), ['I need a little more to do that.', 'Say who, like “call Mom”.']);
  assert.deepEqual(both('missing query'), ['I need a little more to do that.', 'Say what to look for, like “play lofi beats”.']);
  assert.deepEqual(both('missing app'), ['I need a little more to do that.', 'Say which app, like “open WhatsApp”.']);
  assert.deepEqual(both('missing destination'), ['I need a little more to do that.', 'Say where, like “directions to Pune Station”.']);
  assert.deepEqual(both('gibberish'), ['Sorry, I didn’t catch that.', 'Try saying it another way.']);
  assert.deepEqual(both('chit-chat'), ['Sorry, I can’t help with that yet.', 'I do phone actions, like timers, messages and directions.']);
  assert.deepEqual(both('unsupported task'), ['Sorry, I can’t help with that yet.', 'I can’t do that on this phone yet.']);
});

test('places and contacts are title-cased, small words stay lower', () => {
  const nav = d('navigate', { destination: 'starbucks on fc road' });
  assert.equal(nav.layout.kind === 'route' && nav.layout.destination, 'Starbucks on Fc Road');
  assert.equal(nav.spoken, 'Getting directions to Starbucks on Fc Road.');
  const call = d('call_contact', { contact: 'ravi kumar' });
  assert.equal(call.spoken, 'Ready to call Ravi Kumar.');
  assert.equal(call.layout.kind === 'call' && call.layout.initials, 'RK');
  const keep = d('send_message', { contact: 'DJ Rao', text: 'hi' });
  assert.equal(keep.layout.kind === 'message' && keep.layout.contact, 'DJ Rao');
});

test('status only speaks up for next steps and failures; the raw receipt goes to details', () => {
  const ok = d('flashlight', { state: 'on' }, { ok: true, message: 'Flashlight on' });
  assert.deepEqual(ok.status, { ok: true, text: '' });
  assert.equal(ok.receipt, 'Flashlight on');
  assert.deepEqual(d('flashlight', { state: 'on' }, null).status, { ok: true, text: 'Dry run · nothing was executed' });
  assert.equal(d('flashlight', { state: 'on' }, null).receipt, null);
  assert.equal(d('send_message', { contact: 'Mom', text: 'hi' }).status.text, 'Tap Send in Messages to send it.');
  assert.equal(d('send_message', { contact: 'Mom', text: 'hi', app: 'whatsapp' }).status.text, 'Tap Send in WhatsApp to send it.');
  assert.equal(d('call_contact', { contact: 'Mom' }).status.text, 'Tap Call in the dialer.');
  assert.equal(d('create_reminder', { text: 'x', date: 'tomorrow' }).status.text, '');
});

test('failures speak authored sentences; the raw error stays in the receipt', () => {
  const fail = d('call_contact', { contact: 'mom' }, { ok: false, message: 'Contact "mom" not found' });
  assert.equal(fail.spoken, 'I couldn’t find Mom in your contacts.');
  assert.deepEqual(fail.status, { ok: false, text: 'Check the name in Contacts and try again.' });
  assert.equal(fail.receipt, 'Contact "mom" not found');
  const torch = d('flashlight', { state: 'on' }, { ok: false, message: 'No camera with a flash' });
  assert.equal(torch.spoken, 'I couldn’t switch the flashlight.');
  assert.deepEqual(torch.status, { ok: false, text: '' });
  assert.equal(d('open_app', { app: 'foo' }, { ok: false, message: 'No installed app matches "foo"' }).spoken, 'No app called Foo is installed.');
  assert.equal(d('set_timer', { duration_seconds: 60 }, { ok: false, message: 'boom' }).spoken, 'I couldn’t start a timer in Clock.');
  assert.equal(d('navigate', { destination: 'x' }, { ok: false, message: 'boom' }).spoken, 'I couldn’t open Maps.');
});

test('an SMS draft without a recipient says so instead of "Tap Send"', () => {
  const s = d('send_message', { contact: 'mom', text: 'hi' }, { ok: true, message: 'Contact "mom" not found - SMS draft opened without recipient' });
  assert.deepEqual(s.status, { ok: false, text: 'Mom isn’t in your contacts. Add the recipient in Messages.' });
});

test('failures and errors', () => {
  const f = describeFailure(['no JSON object found']);
  assert.equal(f.spoken, 'I couldn’t turn that into a command.');
  assert.deepEqual(f.layout, { kind: 'unknown', reason: 'Try saying it another way.' });
  assert.deepEqual(f.status, { ok: false, text: '' });
  assert.equal(f.receipt, 'no JSON object found');
  const e = describeError('Model not installed');
  assert.equal(e.spoken, 'Something went wrong.');
  assert.deepEqual(e.status, { ok: false, text: '' });
  assert.deepEqual(e.layout, { kind: 'unknown', reason: 'Model not installed' });
});
