// Jam mode: a band loops a progression; the scale glows on the keyboard so nothing sounds wrong.
// Small challenges every few bars turn improvising into a game.
import { h, clear, keyboard, clock } from '../core/ui.js';
import * as input from '../core/input.js';
import * as audio from '../core/audio.js';
import { Band, GROOVES } from '../core/band.js';
import { pop, sfx, confetti } from '../core/fx.js';
import * as game from '../core/game.js';
import { PRETTY, mod12, scalePcs, parseChord, voiceChord } from '../core/theory.js';

const PROGS = {
  'I–V–vi–IV (pop)': ['I', 'V', 'vi', 'IV'],
  'vi–IV–I–V (emotional)': ['vi', 'IV', 'I', 'V'],
  'I–IV–V (rock & folk)': ['I', 'IV', 'V', 'IV'],
  'ii–V–I (jazz)': ['ii', 'V', 'I', 'I'],
  '12-bar blues': ['I', 'I', 'I', 'I', 'IV', 'IV', 'I', 'I', 'V', 'IV', 'I', 'V'],
  'vi–V–IV–V (Bollywood minor)': ['vi', 'V', 'IV', 'V'],
};
const NUM = { I: [0, ''], ii: [2, 'm'], iii: [4, 'm'], IV: [5, ''], V: [7, ''], vi: [9, 'm'] };
const chordsIn = (key, prog) => prog.map((r) => PRETTY[mod12(key + NUM[r][0])] + NUM[r][1]);

const CHALLENGES = [
  { text: 'Land on the chord\'s root right on beat 1', kind: 'root' },
  { text: 'Use only 3 different notes for 4 bars', kind: 'three' },
  { text: 'Play long notes: hold each one for a beat or more', kind: 'long' },
  { text: 'Answer the band: play only in bars 2 and 4', kind: 'answer' },
  { text: 'Climb: each note higher than the last', kind: 'climb' },
  { text: 'Free play: anything goes', kind: 'free' },
];

export function render(view) {
  let key = 0,
    progName = Object.keys(PROGS)[0],
    groove = 'pop',
    bpm = 92,
    scaleType = 'pentatonic';
  let band = null,
    score = 0,
    combo = 0,
    startedAt = 0,
    challenge = null,
    chNotes = [],
    lastNote = null,
    curChord = null;
  const kb = keyboard({ from: 48, to: 84, labels: 'none' });
  const clk = clock({ size: 230, lit: [] });
  const scoreEl = h('div.big-note', '0');
  const comboEl = h('div.small.muted', '');
  const chordBar = h('div.chordbar');
  const chEl = h('div.banner', 'Press Start. The band counts you in, then improvise with the glowing keys.');
  const timeEl = h('span.small.muted', '0:00');
  const startBtn = h('button.btn.primary', { type: 'button', onclick: () => (band?.running ? stop() : start()) }, 'Start jam');

  const keySel = h('select', { style: { width: 'auto' }, onchange: (e) => ((key = +e.target.value), refresh()) }, PRETTY.map((n, i) => h('option', { value: i }, n)));
  const progSel = h('select', { style: { width: 'auto' }, onchange: (e) => ((progName = e.target.value), refresh()) }, Object.keys(PROGS).map((n) => h('option', { value: n }, n)));
  const grooveSel = h('select', { style: { width: 'auto' }, onchange: (e) => ((groove = e.target.value), (bpm = groove === 'dadra' ? 76 : groove === 'ballad' ? 72 : groove === 'funk' ? 100 : 92), (bpmIn.value = bpm), (bpmLbl.textContent = bpm + ' BPM'), refresh(), band && startBand()) }, Object.entries(GROOVES).map(([k, g]) => h('option', { value: k }, g.name)));
  const scaleSel = h('select', { style: { width: 'auto' }, onchange: (e) => ((scaleType = e.target.value), refresh()) }, h('option', { value: 'pentatonic' }, 'Pentatonic: can\'t go wrong'), h('option', { value: 'major' }, 'Full major scale'), h('option', { value: 'blues' }, 'Blues scale'));
  const bpmLbl = h('span.small.muted', bpm + ' BPM');
  const bpmIn = h('input', { type: 'range', min: 56, max: 140, value: bpm, oninput: (e) => ((bpm = +e.target.value), (bpmLbl.textContent = bpm + ' BPM')), onchange: () => band && startBand() });

  const chords = () => chordsIn(key, PROGS[progName]);
  // the "home" for the scale: minor progressions centre on vi
  const home = () => (PROGS[progName][0] === 'vi' ? mod12(key + 9) : key);
  const scale = () => {
    const minor = PROGS[progName][0] === 'vi';
    if (scaleType === 'pentatonic') return scalePcs(home(), minor ? 'minorPentatonic' : 'pentatonic');
    if (scaleType === 'blues') return scalePcs(home(), 'blues');
    return scalePcs(key, 'major');
  };
  function refresh() {
    kb.target(scale(), { pcOnly: true });
    clk.set(scale());
    clear(chordBar);
    chords().forEach((c) => chordBar.appendChild(h('div.c', c)));
    if (band) band.chords = chords();
  }
  function start() {
    audio.audioCtx();
    score = 0;
    combo = 0;
    scoreEl.textContent = '0';
    startedAt = 0;
    startBand();
    startBtn.textContent = 'Stop';
  }
  /** Count the band in; also used to pick up a new tempo or groove mid-jam. */
  function startBand() {
    band?.stop();
    challenge = null;
    band = new Band({
      bpm,
      chords: chords(),
      groove,
      onBar: (bar, chord) => {
        if (!startedAt) startedAt = performance.now();
        curChord = chord;
        const i = bar % chords().length;
        [...chordBar.children].forEach((el, k) => (el.className = 'c' + (k === i ? ' now' : k === (i + 1) % chords().length ? ' next' : '')));
        kb.target(parseChord(chord).pcs, { pcOnly: true, cls: 'target2' });
        clk.set(scale(), parseChord(chord).pcs);
        if (bar % 4 === 0) newChallenge(bar);
        const secs = Math.round((performance.now() - startedAt) / 1000);
        timeEl.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
      },
    });
    band.start(1);
  }
  function newChallenge(bar) {
    if (challenge && challenge.kind !== 'free') judgeChallenge();
    challenge = CHALLENGES[(bar / 4) % CHALLENGES.length];
    chNotes = [];
    chEl.textContent = `Challenge: ${challenge.text}`;
  }
  function judgeChallenge() {
    let ok = false;
    const pcs = new Set(chNotes.map((n) => mod12(n.m)));
    if (challenge.kind === 'three') ok = chNotes.length >= 4 && pcs.size <= 3;
    if (challenge.kind === 'long') ok = chNotes.length >= 3 && chNotes.every((n, i) => i === 0 || n.t - chNotes[i - 1].t > (60 / bpm) * 0.9);
    if (challenge.kind === 'climb') ok = chNotes.length >= 4 && chNotes.every((n, i) => i === 0 || n.m > chNotes[i - 1].m);
    if (challenge.kind === 'answer') ok = chNotes.length >= 2 && chNotes.every((n) => n.bar % 2 === 1);
    if (challenge.kind === 'root') ok = chNotes.filter((n) => n.root).length >= 2;
    if (ok) {
      score += 50;
      scoreEl.textContent = String(score);
      pop('Challenge done! +50', { cls: 'xp' });
      sfx('great');
      confetti(50);
    }
  }
  const off = input.on('on', (m, v, t) => {
    if (!band?.running) return;
    const w = band.where(t);
    if (!w || w.bar < 0) return;
    const inScale = scale().includes(mod12(m));
    const chordTone = curChord && parseChord(curChord).pcs.includes(mod12(m));
    const onOne = Math.abs(w.off) < 0.12 && w.beat % GROOVES[groove].beats === 0;
    const isRoot = curChord && mod12(m) === parseChord(curChord).root;
    chNotes.push({ m, t, bar: w.bar, root: onOne && isRoot });
    if (inScale || chordTone) {
      combo++;
      let pts = 1 + Math.floor(combo / 10);
      if (chordTone && onOne) {
        pts += 4;
        kb.flash(m, 'hit', 300);
        if (combo % 5 === 0) pop('Landing!', { cls: 'combo' });
      }
      if (lastNote != null && m === lastNote) pts = Math.max(0, pts - 1); // reward variety
      score += pts;
    } else {
      combo = 0;
      kb.flash(m, 'miss', 250);
    }
    lastNote = m;
    scoreEl.textContent = String(score);
    comboEl.textContent = combo >= 5 ? `Combo ×${combo}` : '';
  });
  function stop() {
    if (!band) return;
    band.stop();
    band = null;
    startBtn.textContent = 'Start jam';
    const secs = startedAt ? Math.round((performance.now() - startedAt) / 1000) : 0;
    if (secs >= 10) {
      const best = game.setHigh('jam', score);
      game.setHigh('jamSecs', secs);
      game.award(Math.min(80, Math.round(score / 15) + Math.round(secs / 6)), 'jam');
      chEl.textContent = `Jammed for ${secs}s, scored ${score}${best ? ' — a new best!' : ''}. Gold keys = the scale, teal = the current chord's notes.`;
    }
  }
  refresh();
  view.append(
    h('div.row.between', h('div', h('h1', 'Jam'), h('p.lead', 'The band loops the chords. Gold keys are safe notes; teal keys are the current chord, the strongest notes to land on.')), h('div.row', h('div.stat', scoreEl, h('span', 'score')), comboEl)),
    h('div.row', h('label.field', 'Key', keySel), h('label.field', 'Chords', progSel), h('label.field', 'Groove', grooveSel), h('label.field', 'Notes', scaleSel), h('label.field', h('span', 'Tempo · ', bpmLbl), bpmIn)),
    h('div.row', startBtn, timeEl),
    chEl,
    h('div.row', { style: { alignItems: 'stretch' } }, h('section.card', { style: { flex: '0 1 280px', alignItems: 'center' } }, clk.el), h('section.card', { style: { flex: '1 1 360px' } }, h('div.small.muted', 'Progression'), chordBar, h('p.small.muted', 'Tip: on beat 1, land on a teal key. Between, wander on the gold ones. Repeating one note scores less than exploring.'))),
    kb.el
  );
  return () => (stop(), off(), kb.destroy());
}
export { voiceChord };
