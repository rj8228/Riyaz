// In-browser analysis of an audio file Raj owns: tempo (BPM) and key.
// Lightweight home-grown versions; Essentia.js / Basic Pitch can replace these later.
import { audioCtx } from './audio.js';
import { PRETTY, camelot } from './theory.js';

export async function decode(file) {
  const buf = await file.arrayBuffer();
  return audioCtx().decodeAudioData(buf);
}

/** Mono, downsampled copy of (part of) the signal. */
function mono(audio, maxSeconds = 90, target = 11025) {
  const sr = audio.sampleRate;
  const step = Math.max(1, Math.round(sr / target));
  const start = Math.floor(Math.min(audio.duration * 0.2, 30) * sr);
  const len = Math.min(audio.length - start, maxSeconds * sr);
  const chans = [...Array(audio.numberOfChannels).keys()].map((c) => audio.getChannelData(c));
  const out = new Float32Array(Math.floor(len / step));
  for (let i = 0; i < out.length; i++) {
    let s = 0;
    for (const ch of chans) s += ch[start + i * step];
    out[i] = s / chans.length;
  }
  return { data: out, sr: sr / step };
}

/** Onset-strength autocorrelation tempo estimate, folded into 70–180 BPM. */
export function bpm(audio) {
  const { data, sr } = mono(audio);
  const hop = 256;
  const env = [];
  let prev = 0;
  for (let i = 0; i + hop < data.length; i += hop) {
    let e = 0;
    for (let j = 0; j < hop; j++) e += data[i + j] * data[i + j];
    e = Math.sqrt(e / hop);
    env.push(Math.max(0, e - prev));
    prev = e;
  }
  const fps = sr / hop;
  let best = 0,
    bestLag = 0;
  for (let b = 70; b <= 180; b += 0.5) {
    const lag = (60 / b) * fps;
    let s = 0;
    for (let i = 0; i + lag * 4 < env.length; i++) {
      const l = Math.round(lag);
      s += env[i] * (env[i + l] + 0.5 * env[i + 2 * l] + 0.25 * env[i + 4 * l]);
    }
    if (s > best) {
      best = s;
      bestLag = b;
    }
  }
  return Math.round(bestLag);
}

// Krumhansl–Schmuckler key profiles
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/** Chroma (12-bin pitch-class energy) via Goertzel over notes C2–B6. */
export function chroma(audio) {
  const { data, sr } = mono(audio, 60, 8000);
  const chromaV = new Array(12).fill(0);
  const frame = 4096;
  const frames = Math.min(60, Math.floor(data.length / frame));
  const stride = Math.floor(data.length / Math.max(1, frames));
  for (let f = 0; f < frames; f++) {
    const off = f * stride;
    for (let m = 36; m < 84; m++) {
      const freq = 440 * Math.pow(2, (m - 69) / 12);
      const k = (2 * Math.PI * freq) / sr;
      const coeff = 2 * Math.cos(k);
      let s1 = 0,
        s2 = 0;
      for (let i = 0; i < frame; i++) {
        const s = data[off + i] + coeff * s1 - s2;
        s2 = s1;
        s1 = s;
      }
      chromaV[m % 12] += Math.sqrt(s1 * s1 + s2 * s2 - coeff * s1 * s2);
    }
  }
  return chromaV;
}
const corr = (a, b) => {
  const ma = a.reduce((x, y) => x + y) / 12,
    mb = b.reduce((x, y) => x + y) / 12;
  let n = 0,
    da = 0,
    db = 0;
  for (let i = 0; i < 12; i++) {
    n += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return n / Math.sqrt(da * db || 1);
};
export function key(audio) {
  const c = chroma(audio);
  let best = { r: -2 };
  for (let root = 0; root < 12; root++) {
    const rot = (p) => p.map((_, i) => p[(i - root + 12) % 12]);
    const rM = corr(c, rot(MAJ)),
      rm = corr(c, rot(MIN));
    if (rM > best.r) best = { r: rM, root, minor: false };
    if (rm > best.r) best = { r: rm, root, minor: true };
  }
  return { ...best, name: `${PRETTY[best.root]} ${best.minor ? 'minor' : 'major'}`, camelot: camelot(best.root, best.minor), confidence: best.r };
}
export async function analyse(file) {
  const audio = await decode(file);
  return { audio, duration: audio.duration, bpm: bpm(audio), key: key(audio) };
}
