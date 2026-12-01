// Built-in songs. Melodies are public domain; chord-loop songs carry only chords
// (lyrics are fetched from LRCLIB at play time, or pasted by Raj).
// Melody format: "E4:1 E4:1 F4:1 G4:1" (note:beats, R = rest). Chords: one per bar.

export const BUILT_IN = [
  {
    id: 'ode',
    title: 'Ode to Joy',
    artist: 'Beethoven',
    lang: 'Instrumental',
    key: 'C',
    bpm: 96,
    melody: 'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:0.5 D4:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:0.5 C4:2',
    chords: ['C', 'G', 'C', 'G', 'C', 'G', 'C', 'G'],
    needs: ['u1l2'],
  },
  {
    id: 'twinkle',
    title: 'Twinkle Twinkle Little Star',
    artist: 'Traditional',
    lang: 'English',
    key: 'C',
    bpm: 90,
    melody: 'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2',
    chords: ['C', 'C', 'F', 'C', 'F', 'C', 'G', 'C', 'C', 'F', 'C', 'G', 'C', 'F', 'C', 'G', 'C', 'C', 'F', 'C', 'F', 'C', 'G', 'C'],
    chordBeats: 2,
    sheet: '[C]Twinkle, twinkle, [F]little [C]star\n[F]How I [C]wonder [G]what you [C]are\n[C]Up a[F]bove the [C]world so [G]high\n[C]Like a [F]diamond [C]in the [G]sky\n[C]Twinkle, twinkle, [F]little [C]star\n[F]How I [C]wonder [G]what you [C]are',
    needs: ['u2l2'],
  },
  {
    id: 'amazing',
    title: 'Amazing Grace',
    artist: 'Traditional (1779)',
    lang: 'English',
    key: 'C',
    bpm: 80,
    timeSig: 3,
    chords: ['C', 'C', 'F', 'C', 'C', 'C', 'G', 'G', 'C', 'C', 'F', 'C', 'C', 'G', 'C', 'C'],
    sheet: '[C]Amazing [C7]grace, how [F]sweet the [C]sound\nThat saved a wretch like [G]me\nI [C]once was [C7]lost, but [F]now am [C]found\nWas [Am]blind but [G]now I [C]see',
    needs: ['u2l2'],
  },
  {
    id: 'minuet',
    title: 'Minuet in G (opening)',
    artist: 'Petzold, attr. Bach',
    lang: 'Instrumental',
    key: 'G',
    bpm: 100,
    timeSig: 3,
    melody: 'D5:1 G4:0.5 A4:0.5 B4:0.5 C5:0.5 D5:1 G4:1 G4:1 E5:1 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 G5:1 G4:1 G4:1 C5:1 D5:0.5 C5:0.5 B4:0.5 A4:0.5 B4:1 C5:0.5 B4:0.5 A4:0.5 G4:0.5 F#4:1 G4:0.5 A4:0.5 B4:0.5 G4:0.5 A4:3',
    chords: ['G', 'C', 'G', 'G', 'C', 'G', 'D', 'D'],
    needs: ['u3l2'],
  },
  // Starter templates for Raj's test songs: chord loops only (from common beginner charts).
  // Lyrics come from LRCLIB; edit the chords if a section doesn't match.
  {
    id: 'raabta',
    title: 'Raabta',
    artist: 'Arijit Singh',
    lang: 'Hindi',
    key: 'C',
    bpm: 84,
    loop: ['C', 'G', 'Am', 'F'],
    template: true,
    needs: ['u2l3'],
  },
  {
    id: 'letitbe',
    title: 'Let It Be',
    artist: 'The Beatles',
    lang: 'English',
    key: 'C',
    bpm: 72,
    loop: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'],
    template: true,
    needs: ['u2l3'],
  },
  {
    id: 'tumhiho',
    title: 'Tum Hi Ho',
    artist: 'Arijit Singh',
    lang: 'Hindi',
    key: 'G',
    bpm: 94,
    loop: ['Em', 'C', 'G', 'D'],
    template: true,
    needs: ['u3l3'],
  },
];

/** "E4:1 R:0.5 F#4:2" → [{midi, beats}] */
export function parseMelody(str) {
  if (!str) return [];
  return str
    .trim()
    .split(/\s+/)
    .map((tok) => {
      const [n, b] = tok.split(':');
      const beats = parseFloat(b || '1');
      if (n === 'R') return { midi: null, beats };
      const m = /^([A-G][#b]?)(-?\d)$/.exec(n);
      const PCS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
      let p = PCS[m[1][0]];
      if (m[1][1] === '#') p++;
      if (m[1][1] === 'b') p--;
      return { midi: p + (parseInt(m[2], 10) + 1) * 12, beats };
    });
}
