// Ukulele: standard re-entrant tuning G4 C4 E4 A4. Frets per string G, C, E, A.
export const STRINGS = [67, 60, 64, 69];

export const UKE_CHORDS = {
  C: { frets: [0, 0, 0, 3], fingers: [0, 0, 0, 3] },
  Am: { frets: [2, 0, 0, 0], fingers: [2, 0, 0, 0] },
  F: { frets: [2, 0, 1, 0], fingers: [2, 0, 1, 0] },
  G: { frets: [0, 2, 3, 2], fingers: [0, 1, 3, 2] },
  Em: { frets: [0, 4, 3, 2], fingers: [0, 3, 2, 1] },
  D: { frets: [2, 2, 2, 0], fingers: [1, 2, 3, 0] },
  A: { frets: [2, 1, 0, 0], fingers: [2, 1, 0, 0] },
  Dm: { frets: [2, 2, 1, 0], fingers: [2, 3, 1, 0] },
  G7: { frets: [0, 2, 1, 2], fingers: [0, 2, 1, 3] },
  C7: { frets: [0, 0, 0, 1], fingers: [0, 0, 0, 1] },
  E7: { frets: [1, 2, 0, 2], fingers: [1, 2, 0, 3] },
  A7: { frets: [0, 1, 0, 0], fingers: [0, 1, 0, 0] },
  Bb: { frets: [3, 2, 1, 1], fingers: [3, 2, 1, 1] },
  Fmaj7: { frets: [2, 4, 1, 3], fingers: [2, 4, 1, 3] },
};
export const ukeNotes = (name) => {
  const c = UKE_CHORDS[name];
  return c ? c.frets.map((f, i) => (f < 0 ? null : STRINGS[i] + f)).filter((x) => x != null) : null;
};

// Strum patterns on an 8th-note grid (8 slots per 4/4 bar): D, U or '-'.
export const PATTERNS = [
  { id: 'p1', name: 'Down on every beat', grid: ['D', '-', 'D', '-', 'D', '-', 'D', '-'], level: 1 },
  { id: 'p2', name: 'Down, down-up', grid: ['D', '-', 'D', 'U', 'D', '-', 'D', 'U'], level: 2 },
  { id: 'p3', name: 'Island strum: D DU UDU', grid: ['D', '-', 'D', 'U', '-', 'U', 'D', 'U'], level: 3 },
  { id: 'p4', name: 'Calypso: D D UD', grid: ['D', '-', 'D', '-', '-', 'U', 'D', '-'], level: 3 },
];

// The strum-and-sing ladder: the same idea as piano's play-and-sing, for strumming.
export const UKE_STAGES = [
  { id: 1, name: 'Muted changes', tip: 'Strum with your fretting hand resting lightly on the strings so they thud. Only the chord changes matter.' },
  { id: 2, name: 'Down on the beat', tip: 'One down-strum per beat. Sing over this before you add any pattern.' },
  { id: 3, name: 'Pattern on autopilot', tip: 'Play the pattern while counting "1 and 2 and" out loud. Then talk about your day over it.' },
  { id: 4, name: 'Speak the words', tip: 'Speak the lyrics in rhythm over the pattern. The gold words land on beat 1: anchor to them.' },
  { id: 5, name: 'Hum the melody', tip: 'Hum instead of singing words. Your hand should not change at all.' },
  { id: 6, name: 'Sing', tip: 'Sing it. If it falls apart, drop back to stage 2 for one pass, then come back.' },
];
