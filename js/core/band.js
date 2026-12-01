// A small backing band made of synth drums, bass and soft chords, locked to a beat clock.
// Used by Jam mode, Play & Sing and the games, so practice feels like playing with a band.
import { audioCtx, play, BeatClock } from './audio.js';
import { voiceChord, bassNote, parseChord } from './theory.js';

let noiseBuf = null;
function noise() {
  const ac = audioCtx();
  if (noiseBuf) return noiseBuf;
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
const out = () => {
  const ac = audioCtx();
  if (!out.g) {
    out.g = ac.createGain();
    out.g.gain.value = 0.7;
    out.g.connect(ac.destination);
  }
  return out.g;
};
export function setBandVolume(v) {
  out().gain.value = v;
}

export function kick(t, v = 1) {
  const ac = audioCtx();
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(0.9 * v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g).connect(out());
  o.start(t);
  o.stop(t + 0.4);
}
export function snare(t, v = 1) {
  const ac = audioCtx();
  const n = ac.createBufferSource();
  n.buffer = noise();
  const f = ac.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 1500;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.35 * v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  n.connect(f).connect(g).connect(out());
  n.start(t);
  n.stop(t + 0.2);
  const o = ac.createOscillator(),
    og = ac.createGain();
  o.frequency.value = 190;
  og.gain.setValueAtTime(0.25 * v, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  o.connect(og).connect(out());
  o.start(t);
  o.stop(t + 0.1);
}
export function hat(t, v = 1, open = false) {
  const ac = audioCtx();
  const n = ac.createBufferSource();
  n.buffer = noise();
  const f = ac.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 7000;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.13 * v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.25 : 0.05));
  n.connect(f).connect(g).connect(out());
  n.start(t);
  n.stop(t + 0.3);
}
function tabla(t, v = 1, low = false) {
  // a pitched "dha/na"-ish hit for the dadra groove
  const ac = audioCtx();
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(low ? 110 : 420, t);
  o.frequency.exponentialRampToValueAtTime(low ? 70 : 380, t + 0.15);
  g.gain.setValueAtTime(0.5 * v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + (low ? 0.4 : 0.2));
  o.connect(g).connect(out());
  o.start(t);
  o.stop(t + 0.45);
}

// Grooves on a 16th grid (16 steps per 4/4 bar, 12 per 6/8 or 3/4 bar).
// K kick, S snare, h hat, o open hat, D low tabla, N high tabla; bass: B root, F fifth, O octave.
export const GROOVES = {
  pop: { name: 'Pop', steps: 16, beats: 4, drums: ['K---h---S---h---', '----h-K-S---h-h-'].map((s) => s), hat: 'h-h-h-h-h-h-h-h-', bass: 'B-----B-B-------', pad: 'whole' },
  ballad: { name: 'Ballad', steps: 16, beats: 4, drums: ['K-------S-------'], hat: 'h---h---h---h---', bass: 'B-------F-------', pad: 'whole' },
  funk: { name: 'Funk', steps: 16, beats: 4, drums: ['K--K--K-S--K-KS-'], hat: 'hhhhhhhhhhhhhhoh', bass: 'B--B-O-BF--B-O-F', pad: 'stabs' },
  dadra: { name: 'Bollywood 6/8', steps: 12, beats: 6, drums: ['D--N--N--D--', 'D--N--D--N--'], hat: '------------', bass: 'B-----F-----', pad: 'whole', tabla: true },
};

/**
 * Band: give it chords (one per bar), bpm and a groove. Calls onBar(barIndex, chord, time)
 * and onBeat(beat) for the UI. stop() ends it.
 */
export class Band {
  constructor({ bpm = 90, chords = ['C', 'G', 'Am', 'F'], groove = 'pop', pad = true, bass = true, drums = true, onBar = null, onStep = null } = {}) {
    Object.assign(this, { bpm, chords, groove, pad, bass, drums, onBar, onStep });
    this.clock = null;
  }
  get g() {
    return GROOVES[this.groove] || GROOVES.pop;
  }
  get stepDur() {
    return 60 / this.bpm / (this.g.steps / this.g.beats);
  }
  start(countInBars = 1) {
    this.stop();
    const g = this.g;
    const stepsPerBeat = g.steps / g.beats;
    this.clock = new BeatClock({
      bpm: this.bpm * stepsPerBeat,
      beatsPerBar: g.steps,
      clickOn: false,
      onBeat: (i, t) => this.step(i, t),
    });
    this.countIn = countInBars * g.steps;
    this.clock.start(this.countIn);
  }
  step(i, t) {
    const g = this.g;
    const stepsPerBeat = g.steps / g.beats;
    if (i < 0) {
      if (i % stepsPerBeat === 0) hat(t, 1.6, false); // count-in ticks
      this.onStep && this.onStep(i, t);
      return;
    }
    const s = i % g.steps;
    const bar = Math.floor(i / g.steps);
    const chord = this.chords[bar % this.chords.length];
    if (s === 0) this.onBar && this.onBar(bar, chord, t);
    this.onStep && this.onStep(i, t);
    if (this.drums) {
      const pat = g.drums[bar % g.drums.length];
      const c = pat[s];
      if (c === 'K') kick(t);
      if (c === 'S') snare(t);
      if (c === 'D') tabla(t, 1, true);
      if (c === 'N') tabla(t, 0.8, false);
      const hh = g.hat[s];
      if (hh === 'h') hat(t, s % stepsPerBeat === 0 ? 1 : 0.6);
      if (hh === 'o') hat(t, 1, true);
    }
    if (this.bass) {
      const b = g.bass[s];
      const root = bassNote(chord, 36);
      const fifth = root + (parseChord(chord)?.quality === 'dim' ? 6 : 7);
      if (b === 'B') play(root, { when: t, dur: this.stepDur * 3, velocity: 95 });
      if (b === 'F') play(fifth, { when: t, dur: this.stepDur * 3, velocity: 85 });
      if (b === 'O') play(root + 12, { when: t, dur: this.stepDur * 2, velocity: 80 });
    }
    if (this.pad) {
      const v = voiceChord(chord, 60).map((m) => m - 12);
      if (g.pad === 'whole' && s === 0) play(v, { when: t, dur: this.stepDur * g.steps * 0.95, velocity: 38 });
      if (g.pad === 'stabs' && (s === 2 || s === 10)) play(v.map((m) => m + 12), { when: t, dur: this.stepDur * 1.2, velocity: 45 });
    }
  }
  /** Audio time → { bar, beat, off } relative to the groove's beat. */
  where(t) {
    if (!this.clock) return null;
    const g = this.g;
    const stepsPerBeat = g.steps / g.beats;
    const rel = (t - this.clock.t0) / this.clock.spb - this.countIn;
    const beatF = rel / stepsPerBeat;
    const beat = Math.round(beatF);
    return { bar: Math.floor(rel / g.steps), beat, off: (beatF - beat) * (60 / this.bpm) };
  }
  stop() {
    this.clock?.stop();
    this.clock = null;
  }
  get running() {
    return !!this.clock?.running;
  }
}
