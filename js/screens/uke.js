// Ukulele: chord shapes, strum trainer (mic hears strum timing) and the strum & sing ladder.
// The mic judges timing (onsets), not which chord you hold: chord detection from
// a strummed uke is unreliable, so the app trusts your shapes and coaches the rhythm.
import { h, clear, ukeDiagram, toast } from '../core/ui.js';
import * as mic from '../core/mic.js';
import * as audio from '../core/audio.js';
import * as store from '../core/store.js';
import { UKE_CHORDS, PATTERNS, UKE_STAGES, ukeNotes } from '../data/ukulele.js';
import { songBars, renderSheet } from './song.js';
import { transposeChord } from '../core/theory.js';
import * as game from '../core/game.js';
import { sfx } from '../core/fx.js';
import { onLeave, whileHere } from '../core/scope.js';

const COUNTS = ['1', '&', '2', '&', '3', '&', '4', '&'];

function diagramFor(name) {
  const base = name.replace(/\/.*$/, '');
  const c = UKE_CHORDS[base];
  if (!c) return h('div.sub.small.muted', { style: { width: '110px', textAlign: 'center' } }, `${name}: shape not in the app yet`);
  return ukeDiagram(name, c.frets, c.fingers);
}

/**
 * Strum along with a click. Listens for strums (mic onsets, or the space bar / tap button
 * as a fallback) and grades each against the pattern slot it lands nearest.
 */
export const strumAlong = (box, opts) => whileHere(runStrums(box, opts));
function runStrums(box, { chords = ['C'], pattern = PATTERNS[0], bpm = 70, bars = 8, onBar = null, sheet = null, demo = false } = {}) {
  return new Promise(async (resolve) => {
    const grid = h('div.pattern', pattern.grid.map((s, i) => h('span.' + (s === '-' ? 'x' : s), s === '-' ? '·' : s === 'D' ? '↓' : '↑', h('span.cnt', COUNTS[i]))));
    const chordNow = h('div.big-note', chords[0]);
    const diag = h('div');
    const fb = h('div.feedback');
    const stats = h('div.small.muted');
    const tap = h('button.btn', { type: 'button' }, 'Tap here on each strum (or press Space)');
    const actions = h('div.row');
    box.append(h('div.row', { style: { alignItems: 'center' } }, h('div', h('div.small.muted', 'Chord'), chordNow), diag), grid, fb, stats, actions);
    let left = false;
    onLeave(() => (left = true));
    const micOk = await mic.start();
    if (left) return mic.stop();
    if (!micOk) box.insertBefore(h('div.banner', 'No mic: tap the button or press Space on every strum instead.'), grid);
    actions.append(tap);
    const slotDur = () => 60 / bpm / 2;
    let clk = null,
      good = 0,
      total = 0,
      extra = 0,
      graded = new Set();
    const expected = []; // { t, slot, bar }
    const strum = (t) => {
      if (!clk?.running) return;
      // nearest expected strum
      let best = null;
      for (const e of expected) if (!graded.has(e) && Math.abs(e.t - t) < slotDur() * 0.6 && (!best || Math.abs(e.t - t) < Math.abs(best.t - t))) best = e;
      if (!best) {
        extra++;
        return;
      }
      graded.add(best);
      const off = t - best.t;
      const el = grid.children[best.slot];
      const ok = Math.abs(off) < 0.09;
      if (ok) good++;
      el.classList.add(ok ? 'good' : 'late');
      setTimeout(() => el.classList.remove('good', 'late'), slotDur() * 1500);
      fb.textContent = ok ? 'In time' : off < 0 ? `Early (${Math.round(-off * 1000)} ms)` : `Late (${Math.round(off * 1000)} ms)`;
      fb.className = 'feedback ' + (ok ? 'good' : 'hint');
    };
    const micOff = micOk ? mic.listen((f) => f.onset && strum(f.time - 0.03)) : null;
    const key = (e) => e.code === 'Space' && (e.preventDefault(), strum(audio.now()));
    window.addEventListener('keydown', key);
    tap.addEventListener('pointerdown', () => strum(audio.now()));
    const cleanup = () => {
      clk?.stop();
      micOff && micOff();
      window.removeEventListener('keydown', key);
    };
    onLeave(cleanup);
    clk = new audio.BeatClock({
      bpm: bpm * 2, // tick on 8th notes
      beatsPerBar: 8,
      clickOn: false,
      onBeat: (b, at) => {
        if (b < 0) {
          if (b % 2 === 0) audio.click(at, b === -8);
          fb.textContent = `Count-in ${Math.ceil(-b / 2)}`;
          fb.className = 'feedback hint';
          return;
        }
        if (b % 2 === 0) audio.click(at, b % 8 === 0);
        const bar = Math.floor(b / 8),
          slot = b % 8;
        if (bar >= bars) return finish();
        [...grid.children].forEach((s, i) => s.classList.toggle('now', i === slot));
        const c = chords[bar % chords.length];
        if (slot === 0) {
          chordNow.textContent = c;
          clear(diag).appendChild(diagramFor(c));
          onBar && onBar(bar, c);
          const nxt = chords[(bar + 1) % chords.length];
          stats.textContent = `Bar ${bar + 1} of ${bars} · next: ${nxt}`;
        }
        if (demo && pattern.grid[slot] !== '-') audio.strum(ukeNotes(c) || ukeNotes('C'), { when: at, up: pattern.grid[slot] === 'U', velocity: 50 });
        // schedule the expected strum for the slot after next (so it exists before it happens)
        const s2 = (slot + 1) % 8;
        if (pattern.grid[s2] !== '-' && bar + (slot === 7 ? 1 : 0) < bars) {
          expected.push({ t: at + clk.spb, slot: s2, bar });
          total++;
        }
      },
    });
    // the very first slot of bar 1
    clk.start(8);
    if (pattern.grid[0] !== '-') {
      expected.push({ t: clk.t0 + 8 * clk.spb, slot: 0, bar: 0 });
      total++;
    }
    function finish() {
      cleanup();
      const acc = total ? good / total : 0;
      game.award(5 + Math.round(acc * 20), 'strumming');
      if (acc >= 0.85) sfx('great');
      fb.textContent = `${good} of ${total} strums in time${extra > 2 ? `, ${extra} extra` : ''}.`;
      fb.className = 'feedback ' + (acc > 0.7 ? 'good' : 'hint');
      clear(actions);
      actions.append(h('button.btn.primary', { type: 'button', onclick: () => resolve({ accuracy: acc }) }, 'Continue'));
    }
    actions.append(h('button.btn.ghost.sm', { type: 'button', onclick: () => (cleanup(), resolve({ accuracy: 0, skipped: true })) }, 'Skip'));
  });
}

/* ---------------------------------------------------------------- session hook */
export function sessionStep(card, step) {
  if (step.kind === 'uke-warm') return strumAlong(card, { chords: ['C'], pattern: PATTERNS[0], bpm: 70, bars: 4 });
  if (step.kind === 'uke-change') {
    card.appendChild(h('div.uke-grid', step.chords.map((c) => h('div.sub', diagramFor(c)))));
    return strumAlong(card, { chords: step.chords, pattern: PATTERNS[0], bpm: 60, bars: 8 });
  }
  const song = step.song;
  const st = store.get().songProgress['uke:' + song.id]?.stage || 1;
  const pattern = st >= 3 ? PATTERNS[1] : PATTERNS[0];
  card.appendChild(h('p.muted', `Stage ${st} · ${UKE_STAGES[st - 1].name}: ${UKE_STAGES[st - 1].tip}`));
  const sh = renderSheet(song);
  card.appendChild(h('div.sub', { style: { maxHeight: '260px', overflowY: 'auto' } }, sh.el));
  return strumAlong(card, { chords: songBars(song).slice(0, 8), pattern, bpm: Math.min(80, song.bpm || 70), bars: 8, onBar: (b) => sh.highlight(b) });
}

/* ---------------------------------------------------------------- song view (uke) */
export function renderSong(view, song) {
  let stage = store.get().songProgress['uke:' + song.id]?.stage || 1;
  let patternIdx = stage >= 3 ? 1 : 0;
  let bpm = Math.min(song.bpm || 72, 90);
  let transpose = 0;
  const pills = h('div.pills');
  const tip = h('p.muted');
  const patPills = h('div.pills');
  const sheetBox = h('section.card.sheet');
  const work = h('section.card', { style: { flex: '2 1 360px' } });
  const shapes = h('div.uke-grid');
  let sheetView;
  const drawTop = () => {
    clear(pills);
    UKE_STAGES.forEach((s) => pills.appendChild(h('button.pill' + (s.id === stage ? '.on' : ''), { type: 'button', onclick: () => ((stage = s.id), (patternIdx = stage <= 2 ? 0 : Math.max(1, patternIdx)), drawTop()) }, `${s.id} · ${s.name}`)));
    tip.textContent = UKE_STAGES[stage - 1].tip;
    clear(patPills);
    PATTERNS.forEach((p, i) => patPills.appendChild(h('button.pill' + (i === patternIdx ? '.on' : ''), { type: 'button', onclick: () => ((patternIdx = i), drawTop()) }, p.name)));
    clear(sheetBox);
    sheetView = renderSheet(song, transpose);
    sheetBox.appendChild(sheetView.el);
    clear(shapes);
    [...new Set(songBars(song, transpose))].slice(0, 8).forEach((c) => shapes.appendChild(h('div.sub', diagramFor(c))));
  };
  drawTop();
  const startBtn = h('button.btn.primary', {
    type: 'button',
    onclick: async () => {
      clear(work);
      const pattern = stage <= 2 ? PATTERNS[0] : PATTERNS[patternIdx];
      const bars = songBars(song, transpose);
      const r = await strumAlong(work, { chords: bars, pattern, bpm, bars: Math.min(bars.length, 32), onBar: (b) => sheetView.highlight(b) });
      clear(work);
      if (r.accuracy >= 0.75 && stage < 6) {
        store.update((s) => (s.songProgress['uke:' + song.id] = { stage: stage + 1 }));
        work.append(h('h3', 'Nice and steady!'), h('p.muted', `Moving you to stage ${stage + 1}: ${UKE_STAGES[stage].name}.`));
        stage++;
        drawTop();
      } else work.append(h('h3', `${Math.round(r.accuracy * 100)}% in time`), h('p.muted', 'Go again, or slow down a little. Steady beats fast.'));
      work.appendChild(startBtn);
    },
  }, 'Start strumming');
  work.append(h('h3', 'Strum along'), h('p.muted', 'The mic listens for your strums. Click on, 4-beat count-in, then go.'), startBtn);
  view.append(
    h('div.row.between', h('div', h('div.muted.small', [song.artist, song.lang, 'Ukulele'].filter(Boolean).join(' · ')), h('h1', song.title)), h('a.btn.sm.ghost', { href: '#/songs' }, 'All songs')),
    h('div.eyebrow', 'Strum & sing ladder'),
    pills,
    tip,
    h('div.row',
      h('span.small.muted', 'Pattern'), patPills,
      h('button.btn.sm', { type: 'button', onclick: () => ((bpm = Math.max(40, bpm - 5)), (bpmL.textContent = `${bpm} BPM`)) }, 'Slower'),
      (bpmL = h('span.small.muted', `${bpm} BPM`)),
      h('button.btn.sm', { type: 'button', onclick: () => ((bpm = Math.min(140, bpm + 5)), (bpmL.textContent = `${bpm} BPM`)) }, 'Faster'),
      h('button.btn.sm', { type: 'button', onclick: () => ((transpose -= 1), drawTop()) }, 'Key −'),
      h('button.btn.sm', { type: 'button', onclick: () => ((transpose += 1), drawTop()) }, 'Key +')
    ),
    shapes,
    h('div.row', { style: { alignItems: 'flex-start' } }, sheetBox, work)
  );
  return () => mic.stop();
}
let bpmL;

/* ---------------------------------------------------------------- main screen */
export function render(view) {
  const box = h('section.card');
  let sel = ['C', 'Am'];
  const grid = h('div.uke-grid');
  const drawGrid = () => {
    clear(grid);
    Object.keys(UKE_CHORDS).forEach((n) =>
      grid.appendChild(h('div.sub' + (sel.includes(n) ? '.on' : ''), {
        role: 'button',
        tabindex: 0,
        onclick: () => {
          audio.strum(ukeNotes(n));
          sel = sel.includes(n) ? sel.filter((x) => x !== n) : [...sel, n].slice(-4);
          drawGrid();
        },
      }, diagramFor(n)))
    );
  };
  drawGrid();
  let patIdx = 0,
    bpm = 70;
  const patPills = h('div.pills');
  const drawPat = () => {
    clear(patPills);
    PATTERNS.forEach((p, i) => patPills.appendChild(h('button.pill' + (i === patIdx ? '.on' : ''), { type: 'button', onclick: () => ((patIdx = i), drawPat()) }, p.name)));
  };
  drawPat();
  const bpmIn = h('input', { type: 'range', min: 40, max: 140, value: bpm, oninput: (e) => ((bpm = +e.target.value), (bpmLbl.textContent = `${bpm} BPM`)) });
  const bpmLbl = h('span.small.muted', `${bpm} BPM`);
  const go = (demo) => async () => {
    clear(box);
    await strumAlong(box, { chords: sel.length ? sel : ['C'], pattern: PATTERNS[patIdx], bpm, bars: 8, demo });
    clear(box).append(h('p.muted', 'Again?'), h('div.row', h('button.btn.primary', { type: 'button', onclick: go(false) }, 'Strum along'), h('button.btn', { type: 'button', onclick: go(true) }, 'Hear the pattern')));
  };
  box.append(h('h3', 'Strum trainer'), h('p.muted', 'Pick chords above (tap to hear, up to 4), a pattern and a tempo. The app clicks; you strum; the mic checks your timing.'), h('div.row', h('button.btn.primary', { type: 'button', onclick: go(false) }, 'Strum along'), h('button.btn', { type: 'button', onclick: go(true) }, 'Hear the pattern first')));
  view.append(
    h('div', h('h1', 'Ukulele: strum & sing'), h('p.lead', 'Singing while strumming works once the strum runs on autopilot. Build the pattern here, then take a song up the 6-stage ladder from the Songs page.')),
    h('section.card', h('div.row.between', h('h3', 'Chord shapes'), h('span.small.muted', 'Tap to hear; selected ones go in the trainer')), grid),
    h('section.card', h('h3', 'Pattern'), patPills, h('div.row', h('span.small.muted', 'Tempo'), bpmIn, bpmLbl)),
    box,
    h('section.card',
      h('h3', 'How to sing while you strum'),
      h('ol.small', { style: { margin: 0, paddingLeft: '20px', color: 'var(--soft)', display: 'flex', flexDirection: 'column', gap: '6px' } },
        UKE_STAGES.map((s) => h('li', h('b', s.name + ': '), s.tip))),
      h('a.btn', { href: '#/songs' }, 'Pick a song')
    )
  );
  return () => mic.stop();
}
export { transposeChord, toast };
