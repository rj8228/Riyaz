// Note input from a USB MIDI keyboard, the computer keyboard, or on-screen keys.
// Everything funnels into one event bus: 'on' / 'off' with a MIDI note number.
import * as audio from './audio.js';

const listeners = { on: new Set(), off: new Set(), status: new Set() };
const down = new Set();
let midiAccess = null;
let status = { midi: 'off', device: null };
let echo = true; // play our own sound for input (turn off if the MIDI keyboard has speakers)
let qwertyOctave = 60;

export const on = (ev, fn) => {
  listeners[ev].add(fn);
  return () => listeners[ev].delete(fn);
};
const emit = (ev, ...a) => listeners[ev].forEach((fn) => fn(...a));
export const held = () => [...down].sort((a, b) => a - b);
export const getStatus = () => status;
export function setEcho(v) {
  echo = v;
}
export const getEcho = () => echo;

export function press(midi, velocity = 90, source = 'screen') {
  if (down.has(midi)) return;
  down.add(midi);
  if (echo || source !== 'midi') audio.noteOn(midi, velocity);
  emit('on', midi, velocity, audio.now(), source);
}
export function release(midi, source = 'screen') {
  if (!down.has(midi)) return;
  down.delete(midi);
  audio.noteOff(midi);
  emit('off', midi, audio.now(), source);
}

export async function initMidi() {
  if (!navigator.requestMIDIAccess) {
    status = { midi: 'unsupported', device: null };
    emit('status', status);
    return status;
  }
  try {
    midiAccess = await navigator.requestMIDIAccess();
    const hook = () => {
      const inputs = [...midiAccess.inputs.values()];
      inputs.forEach((inp) => (inp.onmidimessage = onMessage));
      status = inputs.length ? { midi: 'connected', device: inputs.map((i) => i.name).join(', ') } : { midi: 'none', device: null };
      emit('status', status);
    };
    midiAccess.onstatechange = hook;
    hook();
  } catch (e) {
    status = { midi: 'denied', device: null };
    emit('status', status);
  }
  return status;
}

function onMessage(e) {
  const [st, note, vel] = e.data;
  const cmd = st & 0xf0;
  if (cmd === 0x90 && vel > 0) press(note, vel, 'midi');
  else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) release(note, 'midi');
}

// Computer keyboard: A W S E D F T G Y H U J K O L P ; ' → C4 upward
const KEYMAP = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17 };
export const keyLabel = (midi) => {
  const off = midi - qwertyOctave;
  const k = Object.keys(KEYMAP).find((key) => KEYMAP[key] === off);
  return k ? k.toUpperCase() : '';
};
export function initQwerty() {
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    const k = e.key.toLowerCase();
    if (k === 'z') return void (qwertyOctave = Math.max(36, qwertyOctave - 12));
    if (k === 'x') return void (qwertyOctave = Math.min(84, qwertyOctave + 12));
    if (k in KEYMAP) {
      e.preventDefault();
      press(qwertyOctave + KEYMAP[k], 90, 'qwerty');
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k in KEYMAP) release(qwertyOctave + KEYMAP[k], 'qwerty');
  });
  window.addEventListener('blur', () => held().forEach((m) => release(m)));
}

/**
 * Run fn once the player plays these notes (any octave), so nobody has to reach for a
 * button. Ignores the keys for a moment first, so the last thing played doesn't count.
 */
export function whenPlayed(notes, fn, { after = 700 } = {}) {
  const want = [...new Set(notes.map((m) => m % 12))];
  const from = performance.now() + after;
  const off = on('on', () => {
    if (performance.now() < from) return;
    const now = held().map((m) => m % 12);
    if (want.every((w) => now.includes(w))) off(), fn();
  });
  return off;
}

/**
 * Wait for the player to play a set of notes together (a chord) or a single note.
 * Resolves with { ok, played } once enough notes are down, judged by pitch class
 * when `anyOctave` is set.
 */
export function waitFor(target, { anyOctave = true, timeoutMs = 0 } = {}) {
  const want = [...new Set(target.map((m) => (anyOctave ? m % 12 : m)))];
  return new Promise((resolve) => {
    let timer = null;
    const check = () => {
      const now = held().map((m) => (anyOctave ? m % 12 : m));
      if (now.length >= want.length) {
        const ok = want.every((w) => now.includes(w)) && now.every((n) => want.includes(n));
        cleanup();
        resolve({ ok, played: held() });
      }
    };
    const offOn = on('on', () => setTimeout(check, 60));
    const cleanup = () => {
      offOn();
      clearTimeout(timer);
    };
    if (timeoutMs) timer = setTimeout(() => (cleanup(), resolve({ ok: false, played: held(), timeout: true })), timeoutMs);
  });
}
