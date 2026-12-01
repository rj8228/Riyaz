// Music theory core: notes as numbers mod 12 (Z12), chords, scales, intervals.
// Shared by every instrument and, later, the DJ app.

export const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const PRETTY = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'Ma', 'ma', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];

export const mod12 = (n) => ((n % 12) + 12) % 12;

/** "C#", "Db", "c" → 0..11, or null */
export function pc(name) {
  if (!name) return null;
  const m = /^([A-Ga-g])([#♯b♭]?)/.exec(name.trim());
  if (!m) return null;
  let n = SHARP.indexOf(m[1].toUpperCase());
  if (m[2] === '#' || m[2] === '♯') n += 1;
  if (m[2] === 'b' || m[2] === '♭') n -= 1;
  return mod12(n);
}

export const midiToName = (m) => `${PRETTY[mod12(m)]}${Math.floor(m / 12) - 1}`;
export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const freqToMidi = (f) => 69 + 12 * Math.log2(f / 440);
/** "C4" → 60 */
export function noteToMidi(s) {
  const m = /^([A-Ga-g][#♯b♭]?)(-?\d)$/.exec(s.trim());
  if (!m) return null;
  return pc(m[1]) + (parseInt(m[2], 10) + 1) * 12;
}

export const INTERVALS = [
  { st: 0, name: 'Unison', short: 'P1' },
  { st: 1, name: 'Minor 2nd', short: 'm2' },
  { st: 2, name: 'Major 2nd', short: 'M2' },
  { st: 3, name: 'Minor 3rd', short: 'm3' },
  { st: 4, name: 'Major 3rd', short: 'M3' },
  { st: 5, name: 'Perfect 4th', short: 'P4' },
  { st: 6, name: 'Tritone', short: 'TT' },
  { st: 7, name: 'Perfect 5th', short: 'P5' },
  { st: 8, name: 'Minor 6th', short: 'm6' },
  { st: 9, name: 'Major 6th', short: 'M6' },
  { st: 10, name: 'Minor 7th', short: 'm7' },
  { st: 11, name: 'Major 7th', short: 'M7' },
  { st: 12, name: 'Octave', short: 'P8' },
];

// Chord qualities as step patterns on the clock.
export const QUALITIES = {
  '': { name: 'major', steps: [0, 4, 7] },
  m: { name: 'minor', steps: [0, 3, 7] },
  '7': { name: 'dominant 7th', steps: [0, 4, 7, 10] },
  maj7: { name: 'major 7th', steps: [0, 4, 7, 11] },
  m7: { name: 'minor 7th', steps: [0, 3, 7, 10] },
  sus2: { name: 'sus2', steps: [0, 2, 7] },
  sus4: { name: 'sus4', steps: [0, 5, 7] },
  dim: { name: 'diminished', steps: [0, 3, 6] },
  aug: { name: 'augmented', steps: [0, 4, 8] },
  '6': { name: 'major 6th', steps: [0, 4, 7, 9] },
  m6: { name: 'minor 6th', steps: [0, 3, 7, 9] },
  add9: { name: 'add9', steps: [0, 2, 4, 7] },
};

/** Parse "Am", "F#m7", "Bb", "G/B" → { root, quality, pcs, bass, name } */
export function parseChord(sym) {
  if (!sym) return null;
  const m = /^([A-G][#♯b♭]?)(maj7|m7|m6|madd9|m|7|sus2|sus4|dim|aug|6|add9|min|maj)?(?:\/([A-G][#♯b♭]?))?$/.exec(sym.trim());
  if (!m) return null;
  let q = m[2] || '';
  if (q === 'min') q = 'm';
  if (q === 'maj') q = '';
  if (q === 'madd9') q = 'm';
  const root = pc(m[1]);
  const qual = QUALITIES[q] || QUALITIES[''];
  return {
    root,
    quality: q,
    pcs: qual.steps.map((s) => mod12(root + s)),
    bass: m[3] ? pc(m[3]) : root,
    name: sym.trim(),
    long: `${PRETTY[root]} ${qual.name}`,
  };
}

/** Voice a chord for the right hand around middle C (close position, root on bottom). */
export function voiceChord(chord, base = 60) {
  const c = typeof chord === 'string' ? parseChord(chord) : chord;
  if (!c) return [];
  let r = base + c.root;
  if (r > base + 7) r -= 12; // keep it in a comfy range, roughly C4–G4 for roots
  return QUALITIES[c.quality].steps.map((s) => r + s);
}
export const bassNote = (chord, base = 48) => {
  const c = typeof chord === 'string' ? parseChord(chord) : chord;
  return c ? base + c.bass : null;
};

/** Identify a chord from a set of MIDI notes (any inversion). */
export function detectChord(midiNotes) {
  const set = [...new Set(midiNotes.map(mod12))];
  if (set.length < 3) return null;
  const lowest = mod12(Math.min(...midiNotes));
  let best = null;
  for (let root = 0; root < 12; root++) {
    for (const [q, def] of Object.entries(QUALITIES)) {
      const pcs = def.steps.map((s) => mod12(root + s));
      if (pcs.length === set.length && pcs.every((p) => set.includes(p))) {
        const score = (root === lowest ? 2 : 0) + (q === '' || q === 'm' ? 1 : 0);
        if (!best || score > best.score) best = { root, quality: q, score };
      }
    }
  }
  if (!best) return null;
  const name = PRETTY[best.root] + best.quality;
  const inv = best.root === lowest ? '' : ` / ${PRETTY[lowest]}`;
  return { name: name + inv, root: best.root, quality: best.quality, long: `${PRETTY[best.root]} ${QUALITIES[best.quality].name}` };
}

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
};
export const scalePcs = (root, type = 'major') => SCALES[type].map((s) => mod12(root + s));

/** Transpose a chord symbol by n semitones, keeping its quality. */
export function transposeChord(sym, n, preferFlats = false) {
  const m = /^([A-G][#♯b♭]?)(.*?)(?:\/([A-G][#♯b♭]?))?$/.exec(sym.trim());
  if (!m) return sym;
  const names = preferFlats ? FLAT : SHARP;
  const root = names[mod12(pc(m[1]) + n)];
  const bass = m[3] ? '/' + names[mod12(pc(m[3]) + n)] : '';
  return root + m[2] + bass;
}

// Circle of fifths and the DJ's Camelot wheel: the same 12 keys, re-ordered.
export const FIFTHS = Array.from({ length: 12 }, (_, i) => mod12(i * 7));
/** Camelot code for a key: major → "8B" for C, minor → "8A" for Am. */
export function camelot(root, minor) {
  const relMajor = minor ? mod12(root + 3) : root;
  const pos = FIFTHS.indexOf(relMajor); // C=0
  const num = ((pos + 7) % 12) + 1; // C major = 8B
  return `${num}${minor ? 'A' : 'B'}`;
}
/** Are two keys an easy harmonic mix? (same, ±1 on the wheel, or relative major/minor) */
export function mixCompatible(a, b) {
  const pa = parseInt(a, 10), pb = parseInt(b, 10);
  const la = a.slice(-1), lb = b.slice(-1);
  const d = Math.min((pa - pb + 12) % 12, (pb - pa + 12) % 12);
  if (la === lb) return d <= 1;
  return d === 0;
}
