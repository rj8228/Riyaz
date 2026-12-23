// One piece from a course, practised the classical way: each hand alone, hands together
// at your own pace, then in time. Moving on never needs a click.
import { h, add, clear, keyboard } from '../core/ui.js';
import * as store from '../core/store.js';
import * as audio from '../core/audio.js';
import * as input from '../core/input.js';
import * as game from '../core/game.js';
import { PIECES, CHAPTERS, ROAD, pieceById } from '../data/book.js';
import { readScore, stepsOf, drawScore } from '../core/score.js';
import { lane, reveal } from '../core/notes.js';
import * as log from '../core/log.js';
import { coach } from '../core/coach.js';
import { fixer, fixing } from '../core/fix.js';
import { fingerHand, positions, thumbOf, placeWords } from '../core/fingers.js';
import { midiToName, PRETTY, mod12 } from '../core/theory.js';
import { onLeave, whileHere } from '../core/scope.js';
import { confetti, pop, sfx } from '../core/fx.js';

const SLOWEST = 70; // %; the − button can still go lower
const bookState = () => store.get().book;

export async function render(view, [id]) {
  const piece = pieceById(id) || ROAD[0];
  store.update((s) => (s.book.at = piece.id));
  const chapter = CHAPTERS[piece.chapter];
  const list = piece.id.startsWith('scale-') ? PIECES.filter((p) => p.chapter === piece.chapter) : ROAD;
  const next = list[list.findIndex((p) => p.id === piece.id) + 1];
  const prev = list[list.findIndex((p) => p.id === piece.id) - 1];
  const heading = h('div.play-title',
    h('div', h('div.eyebrow', `${chapter.title}${piece.composer ? ` · ${piece.composer}` : ''}`), h('h1', piece.title), h('p.muted.small', piece.focus)),
    h('div.row', { style: { gap: '8px' } }, prev ? h('a.btn.sm', { href: `#/piece/${prev.id}` }, 'Previous') : null, next ? h('a.btn.sm', { href: `#/piece/${next.id}` }, 'Next') : null, h('a.btn.sm.ghost', { href: '#/book' }, 'All pieces'))
  );
  return open(view, piece, { next, heading });
}

/**
 * Load a piece and start the player. probe: { bars, tempo, done(accuracy) } plays only the
 * opening, in time, with no repairs: the level test uses it.
 */
export async function open(view, piece, { next = null, heading, probe = null }) {
  const loading = h('p.muted', 'Opening the music…');
  view.appendChild(loading);
  const res = await whileHere(fetch('books/' + piece.file));
  if (!res.ok) throw new Error('This piece could not be loaded. Check your connection and reload.');
  const xml = await whileHere(res.text());
  let score = readScore(xml, { hand: piece.hand });
  if (probe) {
    const end = probe.bars * score.beats * (4 / score.beatType) - score.pickup;
    const early = (n) => n.t < end - 1e-6;
    score = { ...score, notes: score.notes.filter(early), teacher: score.teacher.filter(early), length: Math.min(score.length, end) };
  }
  const sheet = await whileHere(drawScore(xml));
  loading.remove();
  return player(view, { piece, next, score, sheet, heading, probe });
}

function player(view, { piece, next, score, sheet, heading, probe }) {
  const saved = () => bookState().pieces[piece.id] || {};
  const save = (fn) => store.update((s) => fn((s.book.pieces[piece.id] ||= {})));
  const hands = new Set(score.notes.map((n) => n.hand));
  const STAGES = [
    ...(hands.size > 1
      ? [
          { id: 'R', name: 'Right hand', hand: 'R', tip: 'Right hand only. The music waits for you, so look for the right note, not a fast one.' },
          { id: 'L', name: 'Left hand', hand: 'L', tip: 'Left hand only. Say the note names out loud if it helps.' },
        ]
      : []),
    { id: 'slow', name: hands.size > 1 ? 'Together' : 'Read it', tip: 'The music waits for you. Keep your eyes on the page, not on your hands.' },
    { id: 'time', name: 'In time', timed: true, tip: 'Now with the beat. After a slip, finish the bar: we fix it there and then carry on.' },
  ];
  const allSteps = stepsOf(score.notes);
  for (const hand of hands) fingerHand(allSteps, hand);
  const movesIn = (list, hand) => positions(list, hand).map((p, k, ps) => ({ ...p, hand, moved: k > 0 && thumbOf(p) !== thumbOf(ps[k - 1]), was: k > 0 ? thumbOf(ps[k - 1]) : null }));
  // the steps where a hand moves, once for each printed bar; scales move all the time, so they get no drill
  const moveSteps = [...new Map([...hands].flatMap((hand) => movesIn(allSteps, hand).filter((p) => p.moved).map((p) => [hand + allSteps[p.from].bar, p.from]))).values()];
  if (moveSteps.length && moveSteps.length <= 10) STAGES.splice(-1, 0, { id: 'moves', name: 'Hand moves', moves: true, tip: 'Only the places where a hand moves. The music waits: look at the new keys, move, then play.' });
  if (probe) STAGES.splice(0, STAGES.length - 1);
  if (probe) STAGES[0].tip = 'Keep going if you slip. You need 80% to reach the next one.';
  // challenge: straight to playing in time, no lit keys or names, and less room for error
  const prefs = () => {
    const p = store.get().settings.notes;
    return p.hard && !probe ? { ...p, lights: false, names: false } : p;
  };
  const hard = () => prefs().hard && !probe;
  const passMark = () => (hard() ? 0.9 : 0.8);
  let stage = Math.min(saved().stage ?? (hard() ? STAGES.length - 1 : 0), STAGES.length - 1);
  let tempo = probe?.tempo || bookState().tempo;

  const all = score.notes.filter((n) => !n.grace).map((n) => n.m);
  const from = Math.min(...all),
    to = Math.max(...all);
  const kb = keyboard({ from: Math.max(21, Math.min(from - (from % 12), 60)), to: Math.min(108, Math.max(to + ((12 - (to % 12)) % 12), 72)), labels: prefs().names ? 'name' : 'none' });
  kb.el.classList.add('dock');
  const c = coach();
  const fb = h('div.feedback', { 'aria-live': 'polite' });
  const tip = h('p.muted.small');
  const moveEl = h('p.moves', { 'aria-live': 'polite' });
  const streakNow = h('b', '0'),
    streakBest = h('span'),
    streakEl = h('div.streak', streakNow, h('span', 'in a row'), streakBest),
    track = h('div.track', h('i'));
  const pills = h('div.pills');
  const extra = h('div.row', { style: { gap: '8px' } });

  let steps = [],
    i = 0,
    need = [],
    got = [],
    wrong = 0,
    slips = 0, // wrong notes on this step
    clock = null,
    offs = [],
    pos = 0,
    alive = true,
    run = 0,
    fix = null,
    streak = 0,
    hearing = false,
    calm = 0, // until then, stray notes don't count: fingers run on after we jump back
    timed = null; // the run in time, kept while a mistake in it is being fixed
  const wants = (n) => !STAGES[stage].hand || n.hand === STAGES[stage].hand;
  const bpm = () => Math.max(20, Math.round((piece.bpm * tempo) / 100 / unit));

  /* falling notes */
  let falling = [];
  const shortest = Math.min(...score.notes.filter((n) => !n.grace).map((n) => n.dur));
  const unit = 4 / score.beatType; // quarter notes per click
  const fall = lane(kb, () => falling, () => pos, () => prefs().names, () => (shortest <= 0.5 ? 4 : shortest <= 1 ? 5 : 8), { bar: score.beats * unit, pickup: score.pickup, moving: () => !!clock, hands: () => showHands(), shifts: () => shifts });
  kb.lane(fall.el);

  /* fingers */
  let places = [], // { hand, from, to, keys, rest, moved, was } for this stage
    shifts = []; // the moves, as drawn among the falling notes
  const placeAt = (hand, k) => places.find((p) => p.hand === hand && p.to >= k);
  /** The hands themselves, over the keys: before the first note, and when a hand moves while the music waits. */
  function showHands() {
    if (clock || !prefs().fingers || got.length || !steps[i] || (hearing && i > 0)) return null;
    const show = places.filter((p) => p === placeAt(p.hand, i) && (i === 0 || (STAGES[stage].timed && !fix.on) || (p.from === i && p.moved)));
    return show.length ? show : null;
  }
  /** Numbers on the keys for where each hand is now, and a word when it is about to move. */
  function placeHands() {
    const on = prefs().fingers;
    const now = [...hands].map((x) => placeAt(x, i)).filter(Boolean);
    const numbers = (p, soon) => [[p.keys, false], [p.rest, true]].flatMap(([ks, soft]) => Object.entries(ks).map(([f, m]) => ({ m, f, hand: p.hand, soft, soon })));
    // during the last note before a move, the new keys show too
    const next = now.map((p) => places[places.indexOf(p) + 1]).filter((q, k) => q?.moved && q.hand === now[k].hand && q.from > i && now[k].to <= i);
    kb.fingers(on ? [...now.flatMap((p) => numbers(p)), ...next.flatMap((p) => numbers({ ...p, rest: {} }, true))] : []);
    const who = (p) => (p.hand === 'L' ? 'Left' : 'Right');
    let words = '';
    if (on && i === 0) words = now.map((p) => `${who(p)} hand: ${placeWords(p)}.`).join(' ');
    else if (on)
      for (const p of now) {
        const then = places[places.indexOf(p) + 1];
        if (p.moved && p.from === i) words += `${who(p)} hand moves now: ${placeWords(p)}. `;
        else if (then?.hand === p.hand && then.moved && clock) {
          const left = Math.ceil((steps[then.from].t - pos) / unit - 0.05);
          if (left > 0 && left <= 4) words += `${who(p)} hand moves in ${left}: ${placeWords(then)}. `;
        } else if (then?.hand === p.hand && then.moved && then.from - i <= 3 && then.from > i) words += `${who(p)} hand moves soon: ${placeWords(then)}. `;
      }
    moveEl.textContent = words;
    tip.classList.toggle('hidden', !!words);
    moveEl.classList.toggle('hidden', !words);
    moveEl.classList.toggle('now', /now|moves in/.test(words));
    fall.touch();
  }

  const toggle = (key, name, after) => {
    const b = h('button.toggle', { type: 'button', onclick: () => (store.update((s) => (s.settings.notes[key] = !s.settings.notes[key])), draw()) }, name);
    const draw = () => (b.classList.toggle('on', prefs()[key]), b.setAttribute('aria-pressed', String(prefs()[key])), after(prefs()[key]));
    setTimeout(draw);
    return b;
  };
  const tools = h('div.toggles', { role: 'group', 'aria-label': 'What to show' },
    toggle('staff', 'Sheet music', (on) => (sheet.el.classList.toggle('hidden', !on), on && sheet.render())),
    toggle('fall', 'Falling notes', (on) => fall.el.classList.toggle('hidden', !on)),
    toggle('lights', 'Key lights', () => light()),
    toggle('fingers', 'Finger numbers', () => (setFingers(), setShifts(), placeHands())),
    toggle('names', 'Note names', (on) => kb.labels(on ? 'name' : 'none')),
    toggle('fix', 'Fix mistakes now', () => {})
  );
  const challenge = h('button.toggle.hard', { type: 'button', title: 'No lit keys or note names, tighter timing, and 90% to pass', onclick: () => {
    store.update((s) => (s.settings.notes.hard = !s.settings.notes.hard));
    if (hard()) (stage = STAGES.length - 1), setTempo(Math.max(100, tempo));
    drawHard();
    begin();
  } }, 'Challenge');
  const drawHard = () => (challenge.classList.toggle('on', hard()), challenge.setAttribute('aria-pressed', String(hard())), kb.labels(prefs().names ? 'name' : 'none'), fall.touch());

  /** Colour a falling note and keep the streak. Every hit and miss in the piece comes through here. */
  function judge(n, state) {
    const e = falling.find((x) => x.n === n);
    if (e) (e.state = { [n.m]: state }), fall.touch();
  }
  function count(ok) {
    streak = ok ? streak + 1 : 0;
    streakNow.textContent = streak;
    streakEl.classList.toggle('hot', streak >= 10);
    if (ok && streak % 25 === 0) pop(`${streak} in a row`, { cls: 'xp' });
    if (streak > (saved().streak || 0) && streak % 5 === 0 && !probe) save((p) => (p.streak = streak));
    streakBest.textContent = saved().streak ? `best ${saved().streak}` : '';
  }
  /** Something went wrong at step k: say so on the key, by sound, and on the progress line, at once. */
  function missed(k, m, word) {
    count(false);
    fall.say(m, word, 'miss');
    kb.flash(m, 'miss', 600);
    sfx('miss');
    if (!fix.on) track.appendChild(h('u', { style: { left: (k / steps.length) * 100 + '%' } }));
  }

  /** Light the keys to play, if wanted. After a slip they always light, as a hint. */
  function light() {
    const s = steps[i];
    const show = s && !clock && (prefs().lights || slips > 0) ? need : s && clock && prefs().lights ? s.notes : [];
    kb.target(show.filter((n) => n.hand === 'R').map((n) => n.m));
    kb.target(show.filter((n) => n.hand === 'L').map((n) => n.m), { cls: 'target2' });
  }
  function setStage(k) {
    stage = k;
    begin();
  }
  function drawPills() {
    clear(pills);
    STAGES.forEach((s, k) => pills.appendChild(h('button.pill' + (k === stage ? '.on' : saved().done || k < (saved().stage || 0) ? '.done' : ''), { type: 'button', onclick: () => setStage(k) }, `${k + 1} · ${s.name}`)));
    tip.textContent = STAGES[stage].tip;
  }
  function stop() {
    run++;
    clock?.stop();
    clock = null;
    offs.forEach((f) => f());
    offs = [];
    audio.allOff();
  }
  const say = (text, cls = '') => ((fb.textContent = text), (fb.className = 'feedback' + (cls ? ' ' + cls : '')));

  /** Get this stage ready. Pieces that wait start at once; "in time" starts on the first notes. */
  function begin(msg = '') {
    stop();
    drawPills();
    clear(extra);
    drawExtra();
    const notes = score.notes.filter(wants);
    steps = stepsOf(notes);
    if (STAGES[stage].moves) steps = steps.filter((s, k) => moveSteps.some((m) => k >= m - 3 && k <= m + 3));
    const inPlay = new Set(steps.map((s) => s.t));
    falling = notes.filter((n) => !n.grace && inPlay.has(n.t)).map((n) => ({ n, notes: n.hand === 'R' ? [n.m] : [], lh: n.hand === 'L' ? [n.m] : [], beat: n.t, beats: n.dur }));
    setFingers();
    places = [...hands].flatMap((hand) => movesIn(steps, hand));
    setShifts();
    hearing = false;
    i = wrong = slips = 0;
    streak = 0;
    streakNow.textContent = 0;
    [...track.querySelectorAll('u')].forEach((u) => u.remove());
    fall.big('');
    pos = steps[0].t;
    sheet.clear();
    c.reset();
    fix = fixer(steps.length);
    timed = null;
    if (STAGES[stage].timed) {
      load(0);
      say(`${msg} Play ${names(steps[0].notes)} to start.`.trim(), 'hint');
      offs.push(input.whenPlayed(steps[0].notes.map((n) => n.m), () => inTime(0)));
    } else {
      load(0);
      say(msg, 'good');
      offs.push(input.on('on', wait));
    }
  }
  const names = (ns) => ns.map((n) => midiToName(n.m)).join(' ');
  function load(k) {
    i = k;
    slips = 0;
    got = [];
    need = steps[k] ? [...steps[k].notes] : [];
    sheet.at(steps[k]);
    if (!fix?.on) track.firstChild.style.width = (k / steps.length) * 100 + '%';
    light();
    placeHands();
  }
  const setShifts = () => {
    shifts = prefs().fingers ? places.filter((p) => p.moved && thumbOf(p) != null).map((p) => ({ t: steps[p.from].t, beat: unit, hand: p.hand, keys: p.keys, rest: p.rest, was: p.was, to: thumbOf(p), word: `Move: ${placeWords(p)}` })) : [];
    fall.touch();
  };
  const setFingers = () => falling.forEach((e) => (e.fingers = prefs().fingers ? { [e.n.m]: e.n.f } : null));

  /** The music waits for each step. */
  function wait(m, v, t, source) {
    const s = steps[i];
    if (!s) return;
    const k = need.findIndex((n) => n.m === m);
    if (k >= 0) {
      const [n] = need.splice(k, 1);
      kb.flash(m, 'hit');
      judge(n, slips ? 'miss' : 'hit');
      if (!slips) count(true), log.hit();
      got.push({ m, v, t: performance.now(), midi: source === 'midi' });
      if (!slips) sheet.mark(s, [n], 'ok');
      if (need.length) return light();
      c.hit(Math.max(0.125, s.dur), got);
      const to = fix.next(i, slips > 0);
      if (to.loop) (sheet.clear(), forget(to.i), (pos = steps[to.i].t), (calm = performance.now() + 500));
      if (to.fixed && timed) return resume();
      load(to.i);
      say(to.say || '', to.loop ? 'hint' : 'good');
      if (i >= steps.length) finish(steps.length / (steps.length + wrong));
      return;
    }
    // grace notes, and a note of this step played twice, are not mistakes
    if (s.graces.includes(m) || s.notes.some((n) => n.m === m)) return;
    if (performance.now() < calm) return;
    if (!fix.on) wrong++;
    if (++slips === 1) log.slip(need[0].m, m);
    game.recordNote(mod12(need[0].m), false);
    missed(i, m, `✕ ${PRETTY[mod12(m)]}`);
    need.forEach((n) => judge(n, 'miss'));
    sheet.mark(s, need, 'miss');
    const octave = need.find((n) => mod12(n.m) === mod12(m));
    say(octave ? `Right note, wrong octave: go ${octave.m > m ? 'higher' : 'lower'}, to ${midiToName(octave.m)}.` : `That was ${midiToName(m)}. Look for ${names(need)}.`, 'bad');
    light();
  }

  /** Notes from step k on are to be played again: take their colours off. */
  function forget(k) {
    falling.forEach((e) => e.beat >= steps[k].t - 1e-6 && (e.state = null));
    fall.touch();
  }
  /** A slip in time: stop at the end of the bar, put it right, then pick the beat up again. */
  function repair(k) {
    const { from, to } = barOf(k);
    stop();
    timed.bars[from] = (timed.bars[from] || 0) + 1;
    timed.from = from;
    sheet.clear();
    forget(from);
    fall.big('');
    const go = fix.start(from, to);
    calm = performance.now() + 900;
    pos = steps[from].t;
    load(from);
    say(`${timed.why} ${go.say}`, 'hint');
    offs.push(input.on('on', wait));
  }
  function resume() {
    const { from } = timed;
    if (timed.bars[from] > 1) ease(); // the same bar twice
    stop();
    forget(from);
    pos = steps[from].t;
    load(from);
    say(`Fixed. Now in time, from this bar. Play ${names(steps[from].notes)} to start.`, 'good');
    offs.push(input.whenPlayed(steps[from].notes.map((n) => n.m), () => inTime(from)));
  }
  const barLength = score.beats * unit;
  const barStart = (t) => Math.floor((t + score.pickup) / barLength + 1e-6) * barLength - score.pickup;
  /** The steps in the same bar as step k. */
  function barOf(k) {
    const a = barStart(steps[k].t);
    const from = steps.findIndex((s) => s.t >= a - 1e-6);
    let to = k;
    while (steps[to + 1] && steps[to + 1].t < a + barLength - 1e-6) to++;
    // a single long note is no practice: borrow the one before
    return { from: from === to ? Math.max(0, from - 1) : from, to };
  }

  /** With the click, and the teacher's part if the piece has one. Starts at the bar of step `first`. */
  function inTime(first = 0) {
    stop();
    const my = run;
    audio.audioCtx();
    c.reset();
    sheet.clear();
    forget(first);
    const spq = 60 / (bpm() * unit); // seconds per quarter note
    // `first tries` count towards the score; replays after a fix do not
    timed ||= { hits: new Map(), extra: 0, bars: {}, from: 0, why: '' };
    const state = steps.map((s) => ({ t: s.t, left: [...s.notes], hit: 0, got: [] }));
    const total = steps.reduce((a, s) => a + s.notes.length, 0);
    let from = first,
      mistake = null; // { k, end }: the step that went wrong, and when its bar ends
    const slip = (k, why) => {
      if (probe || mistake || !fixing()) return;
      timed.why = why;
      mistake = { k, end: barStart(steps[k].t) + barLength };
    };
    load(first);
    pos = steps[first].t;
    const base = barStart(steps[first].t);
    const lead = score.beats;
    clock = new audio.BeatClock({
      bpm: bpm(),
      beatsPerBar: score.beats,
      onBeat: (b, at) => {
        if (my !== run) return;
        fall.big(b < 0 ? -b : '');
        if (b < 0) return say(`Count-in ${-b}`, 'hint');
        if (b === 0) say('');
        placeHands();
        const q0 = b * unit + base,
          q1 = q0 + unit;
        if (bookState().teacher !== false) for (const n of score.teacher) if (n.t >= q0 - 1e-6 && n.t < q1 - 1e-6) audio.play(n.m, { when: at + (n.t - q0) * spq, dur: n.dur * spq * 0.95, velocity: 48 });
      },
    });
    clock.start(lead);
    const beatNow = () => (clock?.pos == null ? null : clock.pos * unit + base);
    // seconds early or late that still count
    const slack = hard() ? Math.min(0.13, Math.max(0.09, spq * 0.22)) : Math.min(0.24, Math.max(0.15, spq * 0.32));
    offs.push(
      input.on('on', (m, v, t, source) => {
        const q = beatNow();
        if (q == null || q < steps[first].t - 0.5) return;
        let best = null;
        for (const s of state.slice(first)) {
          const d = Math.abs(s.t - q) * spq;
          if (d <= slack && s.left.some((n) => n.m === m) && (!best || d < best.d)) best = { s, d };
        }
        if (!best) {
          if (steps.some((s) => Math.abs(s.t - q) * spq < slack * 1.5 && (s.graces.includes(m) || s.notes.some((n) => n.m === m)))) return;
          timed.extra++;
          let near = first;
          state.forEach((s, k) => k >= first && Math.abs(s.t - q) < Math.abs(state[near].t - q) && (near = k));
          missed(near, m, `✕ ${PRETTY[mod12(m)]}`);
          if (!state[near].bad) log.slip(steps[near].notes[0].m, m);
          state[near].bad = true;
          say(`That was ${midiToName(m)}. The page says ${names(steps[near].notes)}.`, 'bad');
          return slip(near, `You played ${midiToName(m)} instead of ${names(steps[near].notes)}.`);
        }
        const { s } = best;
        const [n] = s.left.splice(s.left.findIndex((x) => x.m === m), 1);
        s.hit++;
        s.got.push({ m, v, t: performance.now(), midi: source === 'midi' });
        kb.flash(m, 'hit');
        judge(n, 'hit');
        count(true);
        const step = steps[state.indexOf(s)];
        sheet.mark(step, [n], 'ok');
        if (!s.left.length) c.hit(Math.max(0.125, step.dur), s.got);
        // which side of the beat, said straight away
        const off = (q - s.t) * spq;
        log.hit(off * 1000);
        const tight = Math.abs(off) < slack * 0.4;
        fall.say(m, tight ? 'Perfect' : off < 0 ? 'Early' : 'Late', tight ? 'good' : 'off');
        if (!tight) say(off < 0 ? 'A little early.' : 'A little late.', 'hint');
        else if (fb.textContent.startsWith('A little')) say('On the beat.', 'good');
        if (n.dur >= 2) holding.set(m, { q, n });
      }),
      input.on('off', (m) => {
        const x = holding.get(m);
        holding.delete(m);
        const q = beatNow();
        if (x && q != null && q - x.q < x.n.dur * 0.55) say(`Hold ${midiToName(m)} longer: ${+(x.n.dur / unit).toFixed(1)} beats.`, 'hint');
      })
    );
    const last = steps.at(-1);
    const holding = new Map(); // long notes being held
    (function tick() {
      if (my !== run || !alive) return;
      const q = beatNow();
      if (q != null) {
        pos = q;
        let k = i;
        while (steps[k + 1] && steps[k + 1].t <= q + 0.02) k++;
        if (k !== i) load(k);
        while (state[from] && (q - state[from].t) * spq > slack) {
          const s = state[from];
          if (!timed.hits.has(from)) timed.hits.set(from, s.hit);
          if (s.left.length) {
            sheet.mark(steps[from], s.left, 'miss');
            s.left.forEach((n) => judge(n, 'miss'));
            s.left.forEach((n) => missed(from, n.m, `Missed ${PRETTY[mod12(n.m)]}`));
            say(`You missed ${names(s.left)}.`, 'bad');
            if (!s.bad) log.slip(s.left[0].m);
            slip(from, `You missed ${names(s.left)}.`);
          }
          from++;
          if (probe && from >= 10 && [...timed.hits.values()].reduce((a, x) => a + x, 0) < from * 0.4) return finish(0);
        }
        if (mistake && q >= Math.min(mistake.end, last.t + last.dur) && from > mistake.k) return repair(mistake.k);
        if (q > last.t + Math.max(last.dur, 1) && from >= state.length) {
          const hits = [...timed.hits.values()].reduce((a, x) => a + x, 0);
          return finish(hits / (total + timed.extra * 0.5));
        }
      }
      requestAnimationFrame(tick);
    })();
  }

  function finish(accuracy) {
    stop();
    const my = run;
    const s = STAGES[stage];
    const pct = Math.round(accuracy * 100);
    const good = accuracy >= passMark();
    fall.big('');
    track.firstChild.style.width = '100%';
    if (probe) return probe.done(accuracy);
    c.say(c.advice(accuracy));
    game.award(6 + Math.round(accuracy * 10), s.name.toLowerCase());
    sfx(good ? 'great' : 'good');
    if (s.timed) log.result(pct, tempo);
    if (s.timed) save((p) => (p.best = Math.max(p.best || 0, pct)));
    const soon = (fn, ms = 1300) => {
      const timer = setTimeout(() => my === run && alive && fn(), ms);
      offs.push(() => clearTimeout(timer));
    };
    if (!good) {
      say(`${pct}% right. Once more, slowly.`, 'hint');
      if (s.timed) ease();
      return soon(() => begin(s.timed ? `${pct}% in time. A little slower now.` : 'Once more, slowly.'), 1800);
    }
    if (!s.timed) {
      save((p) => (p.stage = Math.max(p.stage || 0, stage + 1)));
      say(`${pct}% right. Next: ${STAGES[stage + 1].name}.`, 'good');
      return soon(() => (stage++, begin()));
    }
    const first = !saved().done;
    // clean at this speed: the next piece comes a little faster
    const top = hard() ? 120 : 100;
    const quicker = pct >= 95 && tempo < top;
    if (quicker) setTempo(Math.min(top, tempo + 10));
    save((p) => ((p.done = store.today()), (p.stage = STAGES.length - 1)));
    if (first) (confetti(90), game.award(30, 'piece learned'));
    say(`${pct}% in time. ${first ? 'You have learned this piece.' : 'Lovely.'}${quicker ? ` Speed goes up to ${tempo}%.` : ''}`, 'good');
    if (!next) return;
    // on to the next piece, without a click
    let left = 10;
    clear(extra);
    const line = h('span');
    const go = () => (location.hash = `#/piece/${next.id}`);
    const tell = () => (line.textContent = `Next: ${next.title}. Play any key, or wait ${left} s.`);
    tell();
    const timer = setInterval(() => (--left <= 0 ? go() : tell()), 1000);
    const at = performance.now() + 1500;
    offs.push(() => clearInterval(timer), input.on('on', () => performance.now() > at && go()));
    extra.append(line, h('button.btn.sm', { type: 'button', onclick: () => begin() }, 'Stay on this piece'));
  }

  function hear() {
    begin();
    offs.forEach((f) => f());
    offs = [];
    hearing = true;
    const my = run;
    const spq = 60 / (bpm() * unit);
    const t0 = audio.now() + 0.2;
    const notes = score.notes.filter((n) => !n.grace && wants(n));
    [...notes.map((n) => [n, 78]), ...score.teacher.map((n) => [n, 45])].forEach(([n, velocity]) => audio.play(n.m, { when: t0 + n.t * spq, dur: n.dur * spq * 0.95, velocity }));
    say('Listen, and follow the notes with your eyes. Play any key to stop.', 'hint');
    offs.push(input.on('on', () => begin()));
    (function tick() {
      if (my !== run || !alive) return;
      const q = (audio.now() - t0) / spq;
      pos = Math.max(q, steps[0].t - 1);
      let k = i;
      while (steps[k + 1] && steps[k + 1].t <= q) k++;
      if (k !== i) load(k);
      if (q > score.length + 0.5) return begin('Your turn.');
      requestAnimationFrame(tick);
    })();
  }

  const tempoLbl = h('span.small.muted');
  /** Slow down by itself, but not so far that the gaps between notes are hard to count. */
  const ease = () => tempo > SLOWEST && setTempo(Math.max(SLOWEST, tempo - 10));
  function setTempo(v) {
    tempo = Math.max(30, Math.min(120, v));
    tempoLbl.textContent = `${tempo}%`;
    if (probe) return;
    store.update((s) => (s.book.tempo = tempo));
  }
  function drawExtra() {
    if (probe) return;
    const change = (d) => () => (setTempo(tempo + d), begin());
    add(extra,
      h('button.btn.sm', { type: 'button', onclick: hear }, 'Hear it'),
      h('button.btn.sm', { type: 'button', onclick: () => begin() }, 'Restart'),
      h('div.speed', { role: 'group', 'aria-label': 'Speed' },
        h('button', { type: 'button', 'aria-label': 'Slower', onclick: change(-10) }, '−'), tempoLbl, h('button', { type: 'button', 'aria-label': 'Faster', onclick: change(10) }, '+'))
    );
  }
  setTempo(tempo);
  const options = h('details.options', h('summary.btn.sm', 'Show and hide'),
    h('div.options-box', tools,
      score.teacher.length ? h('label.check', h('input', { type: 'checkbox', checked: bookState().teacher !== false, onchange: (e) => store.update((s) => (s.book.teacher = e.target.checked)) }), 'Teacher plays along') : null));
  drawHard();
  count(false);

  add(view, h('div.play',
    heading,
    probe ? null : h('div.play-bar', h('div.row', { style: { gap: '8px' } }, pills, challenge), h('div.row', { style: { gap: '8px' } }, extra, options)),
    h('div.play-hud', h('div', fb, moveEl, tip), streakEl),
    track, sheet.el, kb.el, c.el),
    piece.credit ? h('p.small.muted', piece.credit) : null);
  sheet.render();
  begin();
  if (matchMedia('(max-width: 820px)').matches) reveal(fb, kb);

  // glide to the next notes while waiting; the clock moves things in time
  let before = performance.now();
  (function frame() {
    if (!alive) return;
    const t = performance.now();
    const dt = Math.min(0.1, (t - before) / 1000);
    before = t;
    if (!clock && (!STAGES[stage].timed || fix.on) && steps[i] && pos < steps[i].t) pos += (steps[i].t - pos) * (1 - Math.exp(-dt * 13));
    fall.draw();
    requestAnimationFrame(frame);
  })();
  const close = () => {
    if (!alive) return;
    alive = false;
    stop();
    sheet.destroy();
    kb.destroy();
  };
  onLeave(close);
  return close;
}
