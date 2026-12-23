// Web Audio engine: a soft piano-like synth, a plucked ukulele voice, a metronome
// and a simple scheduler. No samples to download, so it works offline.
import { midiToFreq } from './theory.js';

let ctx = null;
let master = null;
let comp = null;
let volume = 0.6;

export function audioCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export const now = () => audioCtx().currentTime;
export function setVolume(v) {
  volume = v;
  if (master) master.gain.value = v;
}
export const getVolume = () => volume;

const held = new Map(); // midi → voice, for sustained (keyboard) notes
const scheduled = new Set(); // voices with a set length, so allOff can stop them too

function pianoVoice(midi, velocity = 90, when = 0, dur = null) {
  const ac = audioCtx();
  const t = when || ac.currentTime;
  const f = midiToFreq(midi);
  const vel = Math.max(0.05, velocity / 127);
  const out = ac.createGain();
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  // brighter when struck harder, darker for high notes' decay
  lp.frequency.setValueAtTime(Math.min(12000, f * (4 + 8 * vel)), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2), t + 1.5);
  lp.Q.value = 0.5;
  out.connect(lp).connect(master);

  const partials = [
    [1, 1.0, 'triangle'],
    [2, 0.35, 'sine'],
    [3, 0.12, 'sine'],
    [4.01, 0.06, 'sine'],
  ];
  const oscs = partials.map(([mult, amp, type]) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = f * mult;
    o.detune.value = (Math.random() - 0.5) * 4;
    g.gain.value = amp;
    o.connect(g).connect(out);
    o.start(t);
    return o;
  });
  const peak = 0.32 * vel;
  const decay = 1.2 + 2.5 * Math.max(0, (84 - midi) / 48); // low notes ring longer
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(peak, t + 0.005);
  out.gain.exponentialRampToValueAtTime(peak * 0.45, t + 0.25);
  out.gain.exponentialRampToValueAtTime(0.0008, t + decay + 1.5);
  const voice = {
    stop(at) {
      const s = at || ac.currentTime;
      out.gain.cancelScheduledValues(s);
      out.gain.setTargetAtTime(0, s, 0.08);
      oscs.forEach((o) => o.stop(s + 0.6));
    },
  };
  if (dur != null) {
    voice.stop(t + dur);
    scheduled.add(voice);
    oscs[0].onended = () => scheduled.delete(voice);
  } else oscs.forEach((o) => o.stop(t + decay + 1.6));
  return voice;
}

function ukeVoice(midi, when = 0, velocity = 80) {
  // Karplus-Strong-ish: short noise burst through a tuned feedback delay.
  const ac = audioCtx();
  const t = when || ac.currentTime;
  const f = midiToFreq(midi);
  const len = Math.round(ac.sampleRate * 1.6);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  const period = Math.round(ac.sampleRate / f);
  const noise = Array.from({ length: period }, () => Math.random() * 2 - 1);
  for (let i = 0; i < len; i++) {
    const prev = i >= period ? d[i - period] : noise[i];
    const prev2 = i >= period + 1 ? d[i - period - 1] : noise[(i + 1) % period];
    d[i] = i < period ? noise[i] : 0.497 * (prev + prev2);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const g = ac.createGain();
  g.gain.value = 0.5 * (velocity / 127);
  src.connect(g).connect(master);
  src.start(t);
}

export function noteOn(midi, velocity = 90) {
  noteOff(midi);
  held.set(midi, pianoVoice(midi, velocity));
}
export function noteOff(midi) {
  const v = held.get(midi);
  if (v) {
    v.stop();
    held.delete(midi);
  }
}
export function allOff() {
  held.forEach((v) => v.stop());
  held.clear();
  scheduled.forEach((v) => v.stop());
  scheduled.clear();
}
/** Play a note (or array of notes) now or at a given audio time. */
export function play(notes, { when = 0, dur = 0.8, velocity = 85, instrument = 'piano' } = {}) {
  const list = Array.isArray(notes) ? notes : [notes];
  list.forEach((m) => {
    if (instrument === 'uke') ukeVoice(m, when, velocity);
    else pianoVoice(m, velocity, when, dur);
  });
}
/** Strum a chord on the ukulele voice, low string to high, down or up. */
export function strum(notes, { when = 0, up = false, velocity = 80 } = {}) {
  const t = when || now();
  const list = up ? [...notes].reverse() : notes;
  list.forEach((m, i) => ukeVoice(m, t + i * 0.018, velocity));
}

export function click(when = 0, accent = false) {
  const ac = audioCtx();
  const t = when || ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.value = accent ? 1600 : 1000;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, t + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.06);
}

/** Play a melody: [{midi, beats}] at bpm; returns total seconds. */
export function playSequence(seq, bpm = 90, { instrument = 'piano', start = 0 } = {}) {
  const spb = 60 / bpm;
  let t = (start || now()) + 0.05;
  for (const n of seq) {
    if (n.midi != null) play(n.midi, { when: t, dur: n.beats * spb * 0.95, instrument });
    t += n.beats * spb;
  }
  return t - now();
}

/**
 * A beat clock: calls onBeat(beatIndex, audioTime) slightly ahead of time, with an
 * optional click. Lookahead scheduling keeps it steady even when the UI is busy.
 */
export class BeatClock {
  constructor({ bpm = 80, beatsPerBar = 4, clickOn = true, onBeat = () => {} } = {}) {
    Object.assign(this, { bpm, beatsPerBar, clickOn, onBeat });
    this.timer = null;
    this.beat = 0;
  }
  get spb() {
    return 60 / this.bpm;
  }
  start(countIn = 0) {
    this.stop();
    const ac = audioCtx();
    this.t0 = ac.currentTime + 0.15;
    this.next = this.t0;
    this.countIn = countIn;
    this.beat = -countIn;
    this.timer = setInterval(() => this.tick(), 25);
    this.tick();
  }
  tick() {
    const ac = audioCtx();
    while (this.next < ac.currentTime + 0.12) {
      const b = this.beat;
      if (this.clickOn) click(this.next, mod(b, this.beatsPerBar) === 0);
      const at = this.next;
      const delay = Math.max(0, (at - ac.currentTime) * 1000);
      setTimeout(() => this.timer && this.onBeat(b, at), delay);
      this.beat += 1;
      this.next += this.spb;
    }
  }
  /** Nearest beat to audio time t (0 = first beat after the count-in) and how far off it is in seconds (negative = early). */
  offset(t) {
    const rel = (t - this.t0) / this.spb;
    const nearest = Math.round(rel);
    return { beat: nearest - this.countIn, off: (rel - nearest) * this.spb };
  }
  /** Beats since the count-in ended (negative during it), or null when stopped. */
  get pos() {
    return this.timer ? (audioCtx().currentTime - this.t0) / this.spb - this.countIn : null;
  }
  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
  get running() {
    return !!this.timer;
  }
}
const mod = (a, n) => ((a % n) + n) % n;
