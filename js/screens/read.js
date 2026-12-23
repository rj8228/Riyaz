// Sight-reading: a line of notes on the staff, with nothing lit. Read it, play it, and the
// next line appears. Notes you are slow on come back more often; new ones arrive as you improve.
import { h, add, keyboard } from '../core/ui.js';
import * as store from '../core/store.js';
import * as input from '../core/input.js';
import * as log from '../core/log.js';
import * as game from '../core/game.js';
import { staff, reveal } from '../core/notes.js';
import { midiToName, mod12 } from '../core/theory.js';
import { onLeave } from '../core/scope.js';
import { sfx } from '../core/fx.js';

const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((m) => [0, 2, 4, 5, 7, 9, 11].includes(mod12(m)));
export const LEVELS = [
  { name: 'Middle C, D, E', notes: [60, 62, 64], tip: 'Middle C sits on its own short line, just under the staff.' },
  { name: 'C to G', notes: span(60, 67), tip: 'G is on the line that the clef curls around.' },
  { name: 'G to C', notes: span(65, 72), tip: 'The spaces, from the bottom, spell F A C E.' },
  { name: 'The whole treble staff', notes: span(60, 79), tip: 'Read the distance from the last note: line to space is a step, line to line is a skip.' },
  { name: 'Bass: F to C', notes: span(53, 60), clef: 'bass', tip: 'In bass clef, F is on the line between the two dots.' },
  { name: 'Bass: C to C', notes: span(48, 60), clef: 'bass', tip: 'The spaces, from the bottom, are A C E G.' },
  { name: 'The whole bass staff', notes: span(43, 60), clef: 'bass', tip: 'G is on the bottom line.' },
  { name: 'Both staves', notes: span(48, 72), clef: 'both', tip: 'Left hand reads the lower staff, right hand the upper.' },
  { name: 'Sharps and flats', notes: [...span(60, 77), 61, 63, 66, 68, 70], tip: 'A sharp is the next key up. A flat is the next key down.' },
  { name: 'Two notes at once', notes: span(60, 76), pairs: true, tip: 'Read the lower note, then the distance to the upper one.' },
  { name: 'Chords', notes: span(60, 72), chords: true, tip: 'Three notes stacked on lines, or on spaces, are a chord. Read the bottom note and keep the shape.' },
];
const ROW = 8;

export function render(view) {
  const me = () => store.get().reading;
  let level = Math.min(me().level, LEVELS.length - 1);
  let row = [],
    i = 0,
    need = [],
    slips = 0,
    wrong = 0,
    since = 0,
    times = [],
    clean = 0; // good lines in a row at this level
  const kb = keyboard({ from: 36, to: 84, labels: 'none' });
  const paper = staff([], { per: 4, names: false });
  const fb = h('div.feedback');
  const tip = h('p.muted');
  const stat = h('span.chip.hidden');
  const pick = h('select', { 'aria-label': 'Level', style: { width: 'auto' }, onchange: (e) => ((level = +e.target.value), (clean = 0), line()) }, LEVELS.map((l, k) => h('option', { value: k }, `${k + 1} · ${l.name}`)));
  add(view,
    h('div.row.between', h('div', h('div.eyebrow', 'Sight-reading'), h('h1', 'Read it, play it'), tip), h('div.row', stat, pick)),
    h('section.card', fb, h('div.big-staff', paper.el)),
    kb.el,
    h('p.small.muted', 'The keys stay dark. If you miss a note twice, the right key lights up.')
  );

  /** Slower and missed notes are picked more often. */
  const pickNote = (pool, last) => {
    const w = pool.map((m) => (m === last ? 0.15 : 1) * (0.5 + Math.min(4, me().slow[m] ?? 2)));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    return pool[Math.max(0, w.findIndex((x) => (r -= x) <= 0))];
  };
  function line() {
    const L = LEVELS[level];
    pick.value = level;
    tip.textContent = L.tip;
    let last = null;
    row = Array.from({ length: ROW }, () => {
      const m = (last = pickNote(L.notes, last));
      let ms = [m];
      const k = L.notes.indexOf(m);
      if (L.pairs) ms = [m, L.notes[Math.min(L.notes.length - 1, k + 1 + Math.floor(Math.random() * 4))]];
      if (L.chords) {
        const base = Math.min(k, L.notes.length - 5);
        ms = [0, 2, 4].map((d) => L.notes[base + d]);
      }
      ms = [...new Set(ms)];
      const low = L.clef === 'bass' || (L.clef === 'both' && m < 60);
      return low ? { notes: [], lh: ms, beats: 1 } : { notes: ms, lh: [], beats: 1 };
    });
    paper.set(row, { clefs: L.clef === 'both' ? ['treble', 'bass'] : [L.clef || 'treble'] });
    i = wrong = 0;
    times = [];
    load();
  }
  function load() {
    slips = 0;
    need = [...row[i].notes, ...row[i].lh];
    paper.at(i);
    kb.target([]);
    since = performance.now();
  }
  const off = input.on('on', (m) => {
    const k = need.indexOf(m);
    const all = [...row[i].notes, ...row[i].lh];
    if (k < 0) {
      if (all.includes(m)) return;
      wrong++;
      if (++slips === 1) log.slip(need[0], m);
      kb.flash(m, 'miss');
      paper.wrong(m);
      const same = need.find((n) => mod12(n) === mod12(m));
      fb.textContent = same ? `Right letter, wrong octave: ${same > m ? 'higher' : 'lower'}.` : slips > 1 ? `It is ${need.map(midiToName).join(' ')}.` : `That was ${midiToName(m)}. Try again: is it ${need[0] > m ? 'higher' : 'lower'}?`;
      fb.className = 'feedback bad';
      if (slips > 1) kb.target(need);
      return;
    }
    kb.flash(m, 'hit');
    need.splice(k, 1);
    if (need.length) return;
    const sec = Math.min(8, (performance.now() - since) / 1000) + slips * 2;
    times.push(sec);
    store.update((s) => all.forEach((n) => (s.reading.slow[n] = (s.reading.slow[n] ?? 2) * 0.7 + sec * 0.3)));
    if (!slips) log.hit();
    paper.mark(i, !slips);
    fb.textContent = '';
    i++;
    if (i < row.length) return load();
    done();
  });
  function done() {
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    const acc = ROW / (ROW + wrong);
    stat.classList.remove('hidden');
    stat.textContent = `${Math.round(acc * 100)}% · ${Math.round(60 / mean)} notes a minute`;
    store.update((s) => (s.reading.lines += 1));
    game.award(3 + Math.round(acc * 4), 'reading');
    const limit = LEVELS[level].chords || LEVELS[level].pairs ? 3.2 : 2.2;
    clean = acc >= 0.88 && mean < limit ? clean + 1 : 0;
    if (clean >= 3 && level < LEVELS.length - 1) {
      level++;
      clean = 0;
      store.update((s) => (s.reading.level = Math.max(s.reading.level, level)));
      sfx('level');
      fb.textContent = `Level up: ${LEVELS[level].name}.`;
    } else fb.textContent = acc === 1 ? (mean < limit ? `Clean and quick. ${3 - clean} more like that to level up.` : 'All correct. A little quicker next time.') : 'Next line. Slow is fine: aim for no wrong notes.';
    fb.className = 'feedback good';
    line();
  }
  line();
  fb.textContent = 'Play the highlighted note.';
  fb.className = 'feedback hint';
  reveal(fb, kb);
  const close = () => (off(), kb.destroy());
  onLeave(close);
  return close;
}
