// The notes to play, drawn two ways at once: sheet music, and notes falling onto the keys.
// Both read the same list of events: { notes: [midi], lh: [midi], beats, label }.
import { h, svg, clear } from './ui.js';
import { GLYPHS } from '../data/glyphs.js';
import { PRETTY, mod12, parseChord } from './theory.js';
import * as store from './store.js';

const SP = 9; // px between two staff lines
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
// how many letters above the root each chord step is written
const LETTER_STEPS = [0, 1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 6];
const E4 = 4 * 7 + 2; // bottom line of the treble staff, counted in letters
const G2 = 2 * 7 + 4; // bottom line of the bass staff

/** How a note is written: d = letter position (C4 = 28), acc = -1 flat, 0, 1 sharp. */
export function spell(midi, label) {
  const p = mod12(midi);
  const chord = label ? parseChord(label) : null;
  if (chord && chord.pcs.includes(p)) {
    const root = (/^[A-G]/.exec(chord.name) || ['C'])[0];
    const letter = (LETTERS.indexOf(root) + LETTER_STEPS[mod12(p - chord.root)]) % 7;
    const acc = mod12(p - NATURAL[letter] + 6) - 6;
    if (Math.abs(acc) <= 1) return place(midi, letter, acc);
  }
  const name = PRETTY[p];
  return place(midi, LETTERS.indexOf(name[0]), name[1] === '♯' ? 1 : name[1] === '♭' ? -1 : 0);
}
const place = (midi, letter, acc) => ({ midi, letter, acc, d: Math.round((midi - acc - NATURAL[letter]) / 12 - 1) * 7 + letter });
const nameOf = (s) => LETTERS[s.letter] + (s.acc === 1 ? '♯' : s.acc === -1 ? '♭' : '');

/** Give every event a start beat (and an end), unless it already has one. */
function timeline(events) {
  let at = 0;
  return events.map((e) => {
    const beat = e.beat ?? at;
    at = beat + e.beats;
    return { lh: [], ...e, beat };
  });
}

const glyph = (name, x, y, cls) => svg('path', { d: GLYPHS[name].d, transform: `translate(${x} ${y}) scale(${SP})`, class: cls });

/* ------------------------------------------------------------------ sheet music */
export function staff(list, { per = 4, names = true } = {}) {
  const el = h('div.staff', { role: 'img', 'aria-label': 'Sheet music for the notes to play' });
  let force = null; // draw these clefs whatever the notes are
  let events = [],
    groups = [],
    ppb = 46,
    left = 0,
    total = 0,
    sheet = null,
    playhead = null,
    topY = () => 0,
    now = -1;
  const xOf = (beat) => left + 26 + beat * ppb;

  function draw() {
    clear(el);
    groups = [];
    const all = events.flatMap((e) => [...e.notes, ...e.lh]);
    const twoHands = force ? force.length > 1 : events.some((e) => e.lh.length) || (all.some((m) => m < 55) && all.some((m) => m > 60));
    const bassOnly = !twoHands && all.length > 0 && all.every((m) => m <= 60) && all.some((m) => m < 55);
    const clefs = force || (twoHands ? ['treble', 'bass'] : [bassOnly ? 'bass' : 'treble']);
    // which staff a note goes on
    const clefOf = (e, m) => (!twoHands ? clefs[0] : e.lh.includes(m) || (!events.some((x) => x.lh.length) && m < 60) ? 'bass' : 'treble');
    const marks = events.map((e) => [...new Set([...e.notes, ...e.lh])].map((m) => ({ ...spell(m, e.label), clef: clefOf(e, m), low: { treble: E4, bass: G2 }[clefOf(e, m)] })));
    const ds = (clef) => marks.flat().filter((n) => n.clef === clef).map((n) => n.d - n.low);
    const above = Math.max(3, ...ds(clefs[0]).map((d) => (d - 8) / 2 + 1)) + 1.4;
    const below = Math.max(1.5, ...ds(clefs.at(-1)).map((d) => -d / 2 + 0.8));
    const bottomLine = { [clefs[0]]: (above + 4) * SP };
    if (twoHands) bottomLine.bass = bottomLine.treble + 10 * SP;
    const height = bottomLine[clefs.at(-1)] + (below + 2.4) * SP;
    const yOf = (n) => bottomLine[n.clef] - ((n.d - n.low) * SP) / 2;
    const shortest = Math.min(4, ...events.map((e) => e.beats));
    ppb = shortest <= 0.5 ? 64 : shortest <= 1 ? 46 : shortest <= 2 ? 34 : 28;
    left = 4.2 * SP;
    const last = events.at(-1);
    const beats = last ? last.beat + last.beats : per;
    total = xOf(Math.ceil(beats / per - 1e-6) * per) + 4;

    const lines = (width, root) => clefs.forEach((c) => {
      for (let i = 0; i < 5; i++) root.appendChild(svg('line', { x1: 0, x2: width, y1: bottomLine[c] - i * SP, y2: bottomLine[c] - i * SP, class: 'st-line' }));
    });
    const wide = Math.max(total, 2400); // staff lines run on past the last bar
    sheet = svg('svg', { width: wide, height, class: 'st-sheet' });
    playhead = svg('rect', { x: 0, y: 0, width: 34, height, rx: 8, class: 'st-now', visibility: 'hidden' });
    sheet.appendChild(playhead);
    lines(wide, sheet);
    const y1 = bottomLine[clefs[0]] - 4 * SP,
      y2 = bottomLine[clefs.at(-1)];
    for (let b = per; b <= beats + per - 1e-6; b += per) {
      const x = xOf(b) - 12;
      sheet.appendChild(svg('line', { x1: x, x2: x, y1, y2, class: 'st-line' }));
    }

    let bar = -1;
    let altered = new Map(); // sharps and flats already written in this bar
    events.forEach((e, i) => {
      const b = Math.floor(e.beat / per + 1e-6);
      if (b !== bar) (bar = b), (altered = new Map());
      const g = svg('g', { class: 'st-ev' });
      const x = xOf(e.beat);
      for (const clef of clefs) drawChord(g, marks[i].filter((n) => n.clef === clef).sort((p, q) => p.d - q.d), x, clef === 'bass' && e.lh.length ? e.lhBeats || e.beats : e.beats, yOf, bottomLine[clef], altered);
      if (e.label) g.appendChild(svg('text', { x, y: 13, class: 'st-chord' }, e.label));
      if (names) {
        const text = marks[i].slice().sort((p, q) => p.midi - q.midi).map(nameOf).join(' ');
        if (text.length < 3 || e.beats * ppb > text.length * 8) g.appendChild(svg('text', { x: x + 5, y: height - 5, class: 'st-name', 'text-anchor': text.length < 3 ? 'middle' : 'start' }, text));
      }
      // a rest when the next note starts later than this one ends
      const gap = (events[i + 1]?.beat ?? beats) - (e.beat + e.beats);
      const r = [4, 2, 1, 0.5].find((v) => v <= gap + 1e-6);
      if (r) g.appendChild(glyph('rest' + String(r).replace('.', ''), xOf(e.beat + e.beats), bottomLine[clefs[0]] - (r === 4 ? 3 : 2) * SP, 'st-ink'));
      groups.push(g);
      sheet.appendChild(g);
    });

    // the clefs stay put while the music moves under them
    const front = svg('svg', { width: left + 4, height, class: 'st-front' });
    lines(left + 4, front);
    clefs.forEach((c) => front.appendChild(glyph(c, 4, bottomLine[c] - (c === 'treble' ? 1 : 3) * SP, 'st-ink')));
    if (twoHands) front.appendChild(svg('line', { x1: 0.75, x2: 0.75, y1, y2, class: 'st-line' }));
    el.append(sheet, front);
    el.style.height = height + 'px';
    topY = (m, label) => {
      const n = { ...spell(m, label), clef: twoHands ? (m < 60 ? 'bass' : 'treble') : clefs[0] };
      n.low = n.clef === 'treble' ? E4 : G2;
      return yOf(n);
    };
  }

  function drawChord(g, notes, x, beats, yOf, bottom, altered) {
    if (!notes.length) return;
    const head = beats >= 4 ? 'whole' : beats >= 2 ? 'half' : 'black';
    const w = GLYPHS[head].w * SP;
    const mid = bottom - 2 * SP;
    const ys = notes.map(yOf);
    const hi = Math.min(...ys),
      lo = Math.max(...ys);
    const up = (hi + lo) / 2 > mid - 0.1;
    let shifted = false;
    notes.forEach((n, i) => {
      const y = ys[i];
      for (let l = bottom + SP; l <= y + 0.1; l += SP) g.appendChild(svg('line', { x1: x - 4, x2: x + w + 4, y1: l, y2: l, class: 'st-line' }));
      for (let l = bottom - 5 * SP; l >= y - 0.1; l -= SP) g.appendChild(svg('line', { x1: x - 4, x2: x + w + 4, y1: l, y2: l, class: 'st-line' }));
      shifted = i > 0 && n.d - notes[i - 1].d === 1 && !shifted; // two notes a step apart sit side by side
      const key = n.clef + n.d;
      const before = altered.get(key) || 0;
      if (n.acc || before) {
        const a = n.acc === 1 ? 'sharp' : n.acc === -1 ? 'flat' : 'natural';
        g.appendChild(glyph(a, x - GLYPHS[a].w * SP - 3, y, 'st-ink'));
        altered.set(key, n.acc);
      }
      g.appendChild(glyph(head, x + (shifted ? w : 0), y, 'st-ink'));
      if ([0.75, 1.5, 3, 6].includes(beats)) g.appendChild(svg('circle', { cx: x + w + 6, cy: y - (((n.d - n.low) % 2 + 2) % 2 === 0 ? SP / 2 : 0), r: 1.9, class: 'st-ink' }));
    });
    if (beats >= 4) return;
    const sx = up ? x + w - 0.6 : x + 0.6;
    const end = up ? Math.min(hi - 3.5 * SP, mid) : Math.max(lo + 3.5 * SP, mid);
    g.appendChild(svg('line', { x1: sx, x2: sx, y1: up ? lo - 1.5 : hi + 1.5, y2: end, class: 'st-stem' }));
    if (beats < 1) g.appendChild(glyph(up ? 'flagUp' : 'flagDown', sx - 0.5, end, 'st-ink'));
  }

  function scrollTo(beat, smooth) {
    const room = el.clientWidth;
    if (!room) return;
    const x = Math.min(0, Math.max(room - total, room * 0.35 - xOf(beat)));
    sheet.style.transition = smooth ? '' : 'none';
    sheet.style.transform = `translateX(${x}px)`;
  }
  const api = {
    el,
    set(next, { names: n = names, clefs = force } = {}) {
      names = n;
      force = clefs;
      events = timeline(next);
      draw();
      api.at(Math.min(now, events.length - 1), false);
    },
    /** Event i is the one to play now. */
    at(i, smooth = true) {
      now = i;
      groups.forEach((g, k) => {
        g.classList.toggle('now', k === i);
        g.classList.toggle('done', k < i);
      });
      const e = events[Math.min(Math.max(i, 0), events.length - 1)];
      playhead.setAttribute('visibility', events[i] ? 'visible' : 'hidden');
      if (events[i]) playhead.setAttribute('x', xOf(e.beat) - 12);
      if (e) scrollTo(e.beat, smooth);
    },
    pos: (beat) => scrollTo(Math.max(0, beat), false),
    mark: (i, ok) => groups[i]?.classList.add(ok ? 'ok' : 'miss'),
    unmark: () => groups.forEach((g) => g.classList.remove('ok', 'miss')),
    /** Show a wrong note for a moment, where it would be written. */
    wrong(m) {
      const e = events[now];
      if (!e) return;
      const dot = glyph('black', xOf(e.beat), topY(m, e.label), 'st-wrong');
      sheet.appendChild(dot);
      setTimeout(() => dot.remove(), 700);
    },
  };
  api.set(list);
  return api;
}

/* ------------------------------------------------------------------ falling notes */
export function lane(kb, getEvents, getPos, getNames, getSpan = null) {
  const cv = h('canvas', { 'aria-hidden': 'true' });
  const el = h('div.lane', cv);
  const css = getComputedStyle(document.documentElement);
  const color = (n) => css.getPropertyValue(n).trim();
  const [saffron, teal, line] = [color('--saffron'), color('--teal'), color('--line')];
  let last = '';
  function draw() {
    const W = el.clientWidth,
      H = el.clientHeight;
    const pos = getPos();
    if (!W || !H) return;
    const events = getEvents();
    const box = cv.getBoundingClientRect();
    const probe = kb.keyEl(60)?.getBoundingClientRect().left - box.left;
    const key = [W, H, pos.toFixed(3), probe, events.length, getNames()].join();
    if (key === last && !cv.dirty) return;
    last = key;
    cv.dirty = false;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) (cv.width = Math.round(W * dpr)), (cv.height = Math.round(H * dpr));
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const show = getSpan?.() ?? Math.max(4, 2 * Math.max(...events.map((e) => e.beats), 0));
    const px = H / show;
    g.strokeStyle = line;
    for (let b = Math.ceil(pos); b < pos + show; b++) {
      const y = H - (b - pos) * px;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.textAlign = 'center';
    g.font = '700 12px Inter, sans-serif';
    for (const e of events) {
      if (e.beat > pos + show || e.beat + e.beats < pos) continue;
      for (const m of [...e.notes, ...e.lh]) {
        const k = kb.keyEl(m);
        if (!k) continue;
        const r = k.getBoundingClientRect();
        const x = r.left - box.left + 2,
          w = r.width - 4;
        const bottom = H - (e.beat - pos) * px;
        const tall = Math.max(10, e.beats * px - 4);
        g.fillStyle = e.lh.includes(m) ? teal : saffron;
        g.globalAlpha = k.classList.contains('black') ? 0.8 : 1;
        g.beginPath();
        g.roundRect(x, bottom - tall, w, tall, 5);
        g.fill();
        g.globalAlpha = 1;
        if (getNames() && Math.min(bottom, H) - (bottom - tall) > 17 && w > 12) {
          g.fillStyle = '#1a1408';
          g.fillText(nameOf(spell(m, e.label)), x + w / 2, Math.min(bottom, H) - 6);
        }
      }
    }
  }
  return { el, draw };
}

/** Scroll just enough to see the keys, without losing `top` off the top of the screen. */
export function reveal(top, kb) {
  setTimeout(() => {
    const phone = matchMedia('(max-width: 820px)').matches;
    const over = phone && kb.el.classList.contains('dock') ? Infinity : kb.el.getBoundingClientRect().bottom - (innerHeight - (phone ? 72 : 12));
    const spare = top.getBoundingClientRect().top - (phone ? 70 : 12);
    if (over > 0 && spare > 0) scrollBy({ top: Math.min(over, spare), behavior: 'smooth' });
  }, 150);
}

/* ------------------------------------------------------------------ both, with show/hide */
/**
 * Puts sheet music in `el` and falling notes on top of `kb`.
 * at(i): wait on event i. follow(fn): move with a clock, fn returns the beat (null = stop).
 */
export function noteView(kb, list, { per = 4 } = {}) {
  const prefs = () => store.get().settings.notes;
  let events = timeline(list);
  let pos = 0,
    target = 0,
    clockPos = null,
    cur = 0,
    alive = true,
    before = performance.now();
  const sheet = staff(list, { per, names: prefs().names });
  const fall = kb ? lane(kb, () => events, () => pos, () => prefs().names) : null;
  if (fall) kb.lane(fall.el);
  const pills = [['staff', 'Sheet music'], ...(fall ? [['fall', 'Falling notes']] : []), ['names', 'Note names']].map(([id, name]) => {
    const b = h('button.toggle', { type: 'button', onclick: () => (store.update((s) => (s.settings.notes[id] = !s.settings.notes[id])), apply()) }, name);
    b.dataset.id = id;
    return b;
  });
  const tools = h('div.toggles', { role: 'group', 'aria-label': 'What to show' }, pills);
  function apply() {
    const p = prefs();
    pills.forEach((b) => (b.classList.toggle('on', p[b.dataset.id]), b.setAttribute('aria-pressed', String(p[b.dataset.id]))));
    sheet.el.classList.toggle('hidden', !p.staff);
    fall?.el.classList.toggle('hidden', !p.fall);
    sheet.set(events, { names: p.names });
  }
  apply();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  (function frame() {
    if (!alive) return;
    const t = performance.now();
    const dt = Math.min(0.1, (t - before) / 1000);
    before = t;
    const beat = clockPos?.();
    if (beat != null) {
      pos = beat;
      let i = -1;
      while (events[i + 1] && events[i + 1].beat <= beat + 0.02) i++;
      if (i !== cur) sheet.at((cur = i), true);
    } else pos = calm || Math.abs(target - pos) < 0.004 ? target : pos + (target - pos) * (1 - Math.exp(-dt * 13));
    fall?.draw();
    requestAnimationFrame(frame);
  })();
  // the sheet can only place itself once it has a width
  const size = new ResizeObserver(() => sheet.at(cur, false));
  size.observe(sheet.el);
  return {
    el: h('div.notes', sheet.el),
    tools,
    at(i) {
      clockPos = null;
      cur = i;
      const last = events.at(-1);
      target = events[i]?.beat ?? (last ? last.beat + last.beats : 0);
      sheet.at(i);
    },
    follow(fn) {
      clockPos = fn;
    },
    set(next) {
      events = timeline(next);
      pos = target = cur = 0;
      sheet.set(next);
      sheet.at(0, false);
    },
    append(next) {
      events = timeline(next);
      sheet.set(next);
      sheet.at((cur = events.length - 1), false);
    },
    mark: sheet.mark,
    unmark: sheet.unmark,
    wrong: sheet.wrong,
    destroy() {
      alive = false;
      size.disconnect();
    },
  };
}
