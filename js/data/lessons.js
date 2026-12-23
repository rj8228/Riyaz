// The Path: units of lessons. Each lesson is: see it (clock + idea), hear it, play it, use it.
// Step types are run by screens/lesson.js.

export const UNITS = [
  {
    id: 'u1',
    title: 'The keyboard and C position',
    blurb: 'Find your way around 12 notes that repeat.',
    lessons: [
      {
        id: 'u1l1',
        title: 'Twelve notes, over and over',
        idea: 'The keyboard is the same 12 notes repeating. The clock shows those 12. C sits just left of each pair of black keys. Every C is the same note, higher or lower.',
        lit: [0],
        steps: [
          { type: 'hear', notes: [48, 60, 72], label: 'Three Cs, low to high' },
          { type: 'find', pc: 0, count: 3, prompt: 'Play three different Cs, anywhere on the keyboard.' },
          { type: 'find', pc: 7, count: 2, prompt: 'Now find two Gs. G sits between the 1st and 2nd key of each group of three black keys.' },
        ],
      },
      {
        id: 'u1l2',
        title: 'C position: five fingers, five notes',
        idea: 'Right thumb on middle C. Each finger gets its own key: C D E F G. This is home base for the first songs.',
        lit: [0, 2, 4, 5, 7],
        steps: [
          { type: 'hear', seq: [60, 62, 64, 65, 67, 65, 64, 62, 60], label: 'Up and back down' },
          { type: 'seq', notes: [60, 62, 64, 65, 67], prompt: 'Play C D E F G, fingers 1 to 5.' },
          { type: 'seq', notes: [67, 65, 64, 62, 60], prompt: 'And back down: G F E D C.' },
          { type: 'seq', notes: [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62], prompt: 'Use it: the opening of Ode to Joy. You already know every note.' },
        ],
      },
      {
        id: 'u1l3',
        title: 'Steps on the clock',
        idea: 'One step on the clock is a half step: the very next key, black or white. Two steps is a whole step. Every scale and chord is built from these steps.',
        lit: [0, 1, 2],
        steps: [
          { type: 'hear', seq: [60, 61, 60, 62], label: 'Half step, then whole step' },
          { type: 'seq', notes: [60, 61], prompt: 'Play a half step up from C (one step on the clock).' },
          { type: 'seq', notes: [64, 65], prompt: 'E to F is also a half step, with no black key between them. Play it.' },
          { type: 'seq', notes: [60, 62, 64], prompt: 'Two whole steps: C, D, E.' },
        ],
      },
    ],
  },
  {
    id: 'u2',
    title: 'Chords and your first song',
    blurb: 'Three shapes on the clock unlock hundreds of songs.',
    lessons: [
      {
        id: 'u2l1',
        title: 'C major: your first triangle',
        idea: 'A major chord is one shape on the clock: 4 steps, then 3 steps. From C that lands on C, E, G. Play them together with fingers 1, 3 and 5.',
        lit: [0, 4, 7],
        chord: 'C',
        steps: [
          { type: 'hear', chord: 'C', label: 'C major' },
          { type: 'chord', chord: 'C', prompt: 'Play C, E and G together.' },
          { type: 'chord', chord: 'C', prompt: 'Lift your hand, then play it again without looking.' },
        ],
      },
      {
        id: 'u2l2',
        title: 'F and G: turn the triangle',
        idea: 'Turn the C triangle 5 steps and you get F (F A C). Turn it 7 steps and you get G (G B D). Same shape, new place: that is transposition.',
        lit: [5, 9, 0],
        chord: 'F',
        steps: [
          { type: 'hear', chord: 'F', label: 'F major' },
          { type: 'chord', chord: 'F', prompt: 'Play F, A and C together.' },
          { type: 'hear', chord: 'G', label: 'G major' },
          { type: 'chord', chord: 'G', prompt: 'Play G, B and D together.' },
        ],
      },
      {
        id: 'u2l3',
        title: 'A minor: the sad triangle',
        idea: 'Flip the steps, 3 then 4, and the chord turns minor. A minor is A, C, E. It shares two notes with C major, so moving between them is easy.',
        lit: [9, 0, 4],
        chord: 'Am',
        steps: [
          { type: 'hear', chord: 'Am', label: 'A minor' },
          { type: 'chord', chord: 'Am', prompt: 'Play A, C and E together.' },
          { type: 'chord', chord: 'C', prompt: 'Now C major: move just one finger, A down to G.' },
        ],
      },
      {
        id: 'u2l4',
        title: 'Change chords on the beat',
        idea: 'Songs need chord changes on time. Play each chord once, right on beat 1 of the bar, and let it ring. The click counts 4 beats per bar.',
        lit: [0, 4, 7],
        chord: 'C',
        steps: [
          { type: 'changes', chords: ['C', 'G', 'Am', 'F'], bpm: 60, bars: 8, prompt: 'C, G, Am, F: one chord per bar on beat 1. This loop is the backbone of hundreds of songs.' },
        ],
      },
    ],
  },
  {
    id: 'u3',
    title: 'Scales and keys',
    blurb: 'Why songs sound "in a key", and how to move them.',
    lessons: [
      {
        id: 'u3l1',
        title: 'The C major scale',
        idea: 'All the white keys from C to C. On the clock its pattern is whole, whole, half, whole, whole, whole, half. That shape is what "major" means.',
        lit: [0, 2, 4, 5, 7, 9, 11],
        steps: [
          { type: 'hear', seq: [60, 62, 64, 65, 67, 69, 71, 72], label: 'C major scale' },
          { type: 'seq', notes: [60, 62, 64, 65, 67, 69, 71, 72], prompt: 'Play it up. Tuck your thumb under after E (thumb plays F).' },
        ],
      },
      {
        id: 'u3l2',
        title: 'G major: turn the scale',
        idea: 'Turn the scale shape 7 steps to start on G. Everything is the same except F becomes F♯. One black key changes the whole key.',
        lit: [7, 9, 11, 0, 2, 4, 6],
        steps: [
          { type: 'hear', seq: [67, 69, 71, 72, 74, 76, 78, 79], label: 'G major scale' },
          { type: 'seq', notes: [67, 69, 71, 72, 74, 76, 78, 79], prompt: 'Play G major up. Watch for F♯.' },
        ],
      },
      {
        id: 'u3l3',
        title: 'The circle of fifths',
        idea: 'Reorder the clock by 7 steps at a time and you get the circle of fifths. Neighbouring keys share all but one note. DJs call the same circle the Camelot wheel.',
        lit: [0, 7, 2],
        fifths: true,
        steps: [
          { type: 'hear', chord: 'C', label: 'C' },
          { type: 'hear', chord: 'G', label: 'then G' },
          { type: 'hear', chord: 'D', label: 'then D: each a fifth up' },
          { type: 'chord', chord: 'D', prompt: 'Play D major: D, F♯, A.' },
        ],
      },
    ],
  },
];

export const allLessons = () => UNITS.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u })));
export const lessonById = (id) => allLessons().find((l) => l.id === id);
/** 'u2l3' → '2.3', as shown on the Path. */
export function lessonNumber(id) {
  const ui = UNITS.findIndex((u) => u.lessons.some((l) => l.id === id));
  return `${ui + 1}.${UNITS[ui].lessons.findIndex((l) => l.id === id) + 1}`;
}
export function nextLesson(done) {
  return allLessons().find((l) => !done[l.id]) || allLessons().at(-1);
}

// Warmups grow with the learner (ideas from the old app: five-finger → broken chords → Alberti bass).
export const WARMUPS = [
  { id: 'w1', title: 'Five-finger run', notes: [60, 62, 64, 65, 67, 65, 64, 62, 60] },
  { id: 'w2', title: 'Broken C chord', notes: [60, 64, 67, 64, 60, 64, 67, 72] },
  { id: 'w3', title: 'Alberti bass in C', notes: [48, 55, 52, 55, 48, 55, 52, 55] },
  { id: 'w4', title: 'C and G broken chords', notes: [60, 64, 67, 64, 59, 62, 67, 62, 60] },
];

// The Warm-up screen: short pieces that get harder, one new idea at a time.
const run = (...notes) => notes.map((m) => ({ notes: [m], beats: 1 }));
const chords = (list) => list.map(([label, ...notes]) => ({ notes, beats: 2, label }));
const C = ['C', 60, 64, 67], F = ['F', 65, 69, 72], G = ['G', 67, 71, 74], Am = ['Am', 57, 60, 64];
export const LADDER = [
  { title: 'Five fingers, up and down', tip: 'Thumb on middle C. One finger per key.', events: run(60, 62, 64, 65, 67, 65, 64, 62, 60) },
  { title: 'Skipping', tip: 'Miss out a finger each time: C E, D F, E G.', events: run(60, 64, 62, 65, 64, 67, 65, 62, 60) },
  { title: 'C chord, one note at a time', tip: 'Fingers 1, 3 and 5. This is the C chord, spread out.', events: run(60, 64, 67, 64, 60, 64, 67, 64, 60) },
  { title: 'C chord, all together', tip: 'Now press the three notes at the same moment, four times.', events: chords([C, C, C, C]) },
  { title: 'Rolling C to F', tip: 'Same hand shape. Slide it up to F, then come home.', events: run(60, 64, 67, 64, 65, 69, 72, 69, 67, 64, 60) },
  { title: 'C, F, G, C', tip: 'Keep the hand shape and move the whole hand.', events: chords([C, F, G, C]) },
  { title: 'Five fingers in G', tip: 'The same run, starting on G.', events: run(67, 69, 71, 72, 74, 72, 71, 69, 67) },
  { title: 'C, G, Am, F', tip: 'The four chords in Let It Be and Raabta. Look at the next one before you move.', events: chords([C, G, Am, F]) },
  { title: 'Left hand: rocking bass', tip: 'Left hand, low C. Little finger, thumb, middle, thumb.', events: run(48, 55, 52, 55, 48, 55, 52, 55, 48) },
  { title: 'C, G, Am, F, twice', tip: 'Twice round without stopping.', events: chords([C, G, Am, F, C, G, Am, F]) },
  {
    title: 'Two hands',
    tip: 'Teal notes are for the left hand, gold for the right. Start each group together.',
    events: [[60, 48], [64], [67], [64], [65, 53], [69], [72], [69], [67, 55], [71], [74], [71], [60, 48]].map(([m, l]) => ({ notes: [m], lh: l ? [l] : [], beats: 1 })),
  },
  { title: 'C major scale', tip: 'Tuck your thumb under after E, so it plays F.', events: run(60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60) },
];
