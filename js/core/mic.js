// Microphone: voice pitch (one note at a time, reliable) and strum/onset detection
// (for ukulele timing). Chord recognition from the mic is deliberately not attempted.
import { audioCtx } from './audio.js';
import { freqToMidi } from './theory.js';

let stream = null;
let analyser = null;
let source = null;
let buf = null;
let running = false;
const subs = new Set();
let lastRms = 0;
let lastOnset = 0;
let onsetThresh = 0.035;

export const isOn = () => running;
export function setSensitivity(v) {
  // v 0..1, higher = more sensitive
  onsetThresh = 0.08 - v * 0.07;
}

export async function start() {
  if (running) return true;
  const ac = audioCtx();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  } catch (e) {
    return false;
  }
  source = ac.createMediaStreamSource(stream);
  analyser = ac.createAnalyser();
  analyser.fftSize = 2048;
  buf = new Float32Array(analyser.fftSize);
  source.connect(analyser);
  running = true;
  loop();
  return true;
}
export function stop() {
  running = false;
  stream && stream.getTracks().forEach((t) => t.stop());
  stream = null;
}
/** Subscribe to frames: fn({ freq, midi, cents, clarity, rms, onset, time }) */
export function listen(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

function loop() {
  if (!running) return;
  analyser.getFloatTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  const t = audioCtx().currentTime;
  // onset: a sharp jump in loudness, at most one every 110 ms
  const onset = rms - lastRms > onsetThresh && t - lastOnset > 0.11;
  if (onset) lastOnset = t;
  lastRms = rms * 0.6 + lastRms * 0.4;
  const { freq, clarity } = rms > 0.01 ? yin(buf, audioCtx().sampleRate) : { freq: 0, clarity: 0 };
  let midi = null,
    cents = 0;
  if (freq > 60 && freq < 1400 && clarity > 0.85) {
    const m = freqToMidi(freq);
    midi = Math.round(m);
    cents = Math.round((m - midi) * 100);
  }
  const frame = { freq, midi, exact: midi != null ? freqToMidi(freq) : null, cents, clarity, rms, onset, time: t };
  subs.forEach((fn) => fn(frame));
  requestAnimationFrame(loop);
}

// YIN pitch detector (de Cheveigné & Kawahara), trimmed for speed.
function yin(data, sr) {
  const half = Math.floor(data.length / 2);
  const d = new Float32Array(half);
  for (let tau = 1; tau < half; tau++) {
    let s = 0;
    for (let i = 0; i < half; i++) {
      const diff = data[i] - data[i + tau];
      s += diff * diff;
    }
    d[tau] = s;
  }
  // cumulative mean normalised difference
  d[0] = 1;
  let running = 0;
  for (let tau = 1; tau < half; tau++) {
    running += d[tau];
    d[tau] = (d[tau] * tau) / (running || 1);
  }
  const thresh = 0.12;
  let tau = 2;
  for (; tau < half; tau++) {
    if (d[tau] < thresh) {
      while (tau + 1 < half && d[tau + 1] < d[tau]) tau++;
      break;
    }
  }
  if (tau >= half) return { freq: 0, clarity: 0 };
  // parabolic interpolation
  const x0 = tau > 1 ? d[tau - 1] : d[tau];
  const x2 = tau + 1 < half ? d[tau + 1] : d[tau];
  const better = tau + (x2 - x0) / (2 * (2 * d[tau] - x2 - x0) || 1);
  return { freq: sr / better, clarity: 1 - d[tau] };
}
