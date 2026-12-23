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
/**
 * Falling notes above a keyboard. getPos() is the beat at the "play now" line.
 * An event may carry state: { [midi]: 'hit' | 'miss' }. Options: bar (beats per bar) and
 * pickup draw bar lines; moving() is true while a clock runs, which adds the closing bars
 * that show the exact moment to press. An event's fingers { [midi]: 1–5 } are drawn on the
 * note, and hands() can return places [{ hand, keys, rest }] to draw as hands over the keys.
 * shifts() returns hand moves [{ t, hand, keys, rest, was, to, word }] that fall with the notes.
 */
export function lane(kb, getEvents, getPos, getNames, getSpan = null, { bar = 0, pickup = 0, moving = () => false, hands = () => null, shifts = () => [] } = {}) {
  const cv = h('canvas', { 'aria-hidden': 'true' });
  const big = h('div.lane-big', { 'aria-hidden': 'true' });
  const el = h('div.lane', cv, big);
  const css = getComputedStyle(document.documentElement);
  const color = (n) => css.getPropertyValue(n).trim();
  const [saffron, teal, line, line2, red, text] = ['--saffron', '--teal', '--line', '--line2', '--red', '--text'].map(color);
  const HIT = '#d9fff7';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = '',
    version = 0,
    words = [], // { m, text, kind, t }
    alarm = 0; // when the last miss happened
  function draw() {
    const W = el.clientWidth,
      H = el.clientHeight;
    const pos = getPos();
    if (!W || !H) return;
    const now = performance.now();
    words = words.filter((w) => now - w.t < 900);
    const events = getEvents();
    const box = cv.getBoundingClientRect();
    const probe = kb.keyEl(60)?.getBoundingClientRect().left - box.left;
    const key = [W, H, pos.toFixed(3), probe, events.length, getNames(), version, moving(), !!hands()].join();
    if (key === last && !cv.dirty && !words.length && now - alarm > 500) return;
    last = now - alarm > 500 ? key : '';
    cv.dirty = false;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) (cv.width = Math.round(W * dpr)), (cv.height = Math.round(H * dpr));
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const show = getSpan?.() ?? Math.max(4, 2 * Math.max(...events.map((e) => e.beats), 0));
    // the line sits a little above the keys, so a late note is seen slipping past it
    const Y = H - Math.min(30, H * 0.14);
    const px = Y / show;
    const col = (m) => {
      const r = kb.keyEl(m)?.getBoundingClientRect();
      return r && { x: r.left - box.left + 2, w: r.width - 4 };
    };

    for (let b = Math.ceil(pos); b < pos + show; b++) {
      const y = Y - (b - pos) * px;
      const strong = bar && Math.abs((((b + pickup) % bar) + bar) % bar) < 1e-6;
      g.strokeStyle = strong ? line2 : line;
      g.lineWidth = strong ? 2 : 1;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }

    g.textAlign = 'center';
    const soon = []; // notes about to reach the line
    for (const e of events) {
      if (e.beat > pos + show || e.beat + e.beats < pos - (H - Y) / px) continue;
      for (const m of [...e.notes, ...e.lh]) {
        const c = col(m);
        if (!c) continue;
        const bottom = Y - (e.beat - pos) * px;
        const tall = Math.max(12, e.beats * px - 5);
        const state = e.state?.[m];
        const base = state === 'miss' ? red : state === 'hit' ? HIT : e.lh.includes(m) ? teal : saffron;
        if (!state && e.beat >= pos - 0.02 && e.beat - pos < 1) soon.push({ ...c, base, away: Math.max(0, e.beat - pos) });
        // the body is dim and the leading edge bright: the edge is what you play
        g.fillStyle = base;
        g.globalAlpha = state === 'hit' ? 0.45 : kb.keyEl(m).classList.contains('black') ? 0.6 : 0.72;
        g.beginPath();
        g.roundRect(c.x, bottom - tall, c.w, tall, 6);
        g.fill();
        g.globalAlpha = 1;
        g.beginPath();
        g.roundRect(c.x, bottom - 7, c.w, 7, 3.5);
        g.fill();
        const finger = e.fingers?.[m];
        const word = state === 'miss' ? '✕' : getNames() ? nameOf(spell(m, e.label)) : '';
        if (c.w > 12 && tall > 24 && (word || finger)) {
          // the finger number sits in a dot, beside the name where there is room
          const mid = c.x + c.w / 2;
          const wide = c.w > 44;
          const y = bottom - 12;
          g.fillStyle = '#1a1408';
          g.font = '700 14px Inter, sans-serif';
          if (word && (!finger || wide)) g.fillText(word, finger ? mid + 13 : mid, y);
          else if (word && tall > 46) g.fillText(word, mid, y - 22);
          if (finger) {
            const x = word && wide ? mid - 10 : mid;
            g.beginPath();
            g.arc(x, y - 5, Math.min(10, c.w / 2), 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#f2eee6';
            g.font = '700 13px Inter, sans-serif';
            g.fillText(finger, x, y - 0.5);
          }
        } else if (finger && c.w > 20) {
          // a short note: just the number, on top of it
          const y = bottom - tall / 2;
          g.fillStyle = '#1a1408';
          g.beginPath();
          g.arc(c.x + c.w / 2, y, 9, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#f2eee6';
          g.font = '700 12px Inter, sans-serif';
          g.fillText(finger, c.x + c.w / 2, y + 4);
        }
      }
    }

    for (const s of shifts()) {
      const y = Y - (s.t - pos) * px;
      if (y < -10 || y > H + 20) continue;
      const tone = s.hand === 'L' ? teal : saffron;
      const spots = [1, 2, 3, 4, 5].map((f) => ({ f, soft: s.keys[f] == null, c: col(s.keys[f] ?? s.rest[f]) })).filter((q) => q.c);
      if (!spots.length) continue;
      const left = Math.min(...spots.map((q) => q.c.x)),
        right = Math.max(...spots.map((q) => q.c.x + q.c.w));
      // the beat before the move is the time to travel
      const high = Math.max(34, px * s.beat);
      g.fillStyle = tone;
      g.globalAlpha = 0.2;
      g.fillRect(left, y, right - left, high);
      g.globalAlpha = 1;
      g.fillRect(left, y - 2, right - left, 3);
      const cy = y + 17;
      const [a, b] = [col(s.was), col(s.to)];
      if (a && b) {
        // an arrow from the thumb's old key to its new one
        const [x1, x2] = [a.x + a.w / 2, b.x + b.w / 2];
        const d = Math.sign(x2 - x1);
        g.strokeStyle = text;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x1, cy);
        g.lineTo(x2 - d * 14, cy);
        g.moveTo(x2 - d * 23, cy - 7);
        g.lineTo(x2 - d * 14, cy);
        g.lineTo(x2 - d * 23, cy + 7);
        g.stroke();
      }
      for (const q of spots) {
        g.globalAlpha = q.soft ? 0.5 : 1;
        g.fillStyle = q.f === 1 ? text : tone;
        g.beginPath();
        g.arc(q.c.x + q.c.w / 2, cy, Math.min(13, q.c.w / 2), 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#1a1408';
        g.font = '700 14px Inter, sans-serif';
        g.fillText(q.f, q.c.x + q.c.w / 2, cy + 5);
      }
      g.globalAlpha = 1;
      // the words go on the outside, away from the other hand
      g.font = '700 14px Inter, sans-serif';
      const wide = g.measureText(s.word).width + 16;
      const x = s.hand === 'L' ? left - wide - 8 : right + 8;
      if (x < 0 || x + wide > W) continue; // no room on a phone: the line above the notes says it too
      g.fillStyle = 'rgba(13,15,19,0.9)';
      g.beginPath();
      g.roundRect(x, cy - 14, wide, 28, 8);
      g.fill();
      g.fillStyle = tone;
      g.fillText(s.word, x + wide / 2, cy + 5);
    }

    // the "play now" line, red for a moment after a miss
    const hurt = Math.max(0, 1 - (now - alarm) / 500);
    if (hurt) {
      g.globalAlpha = hurt * 0.22;
      g.fillStyle = red;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
    g.strokeStyle = hurt ? red : text;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, Y);
    g.lineTo(W, Y);
    g.stroke();
    // a landing place for each coming note: two bars close in and meet exactly on time
    for (const s of soon) {
      g.fillStyle = s.base;
      g.globalAlpha = 0.16;
      g.fillRect(s.x, Y, s.w, H - Y);
      g.globalAlpha = 1;
      const half = moving() ? (s.w / 2) * (1 - s.away) : s.away < 0.05 ? s.w / 2 : 0;
      g.fillRect(s.x, Y - 3, half, 7);
      g.fillRect(s.x + s.w - half, Y - 3, half, 7);
    }

    for (const p of hands() || []) drawHand(g, p, col, W, H);

    for (const w of words) {
      const c = col(w.m);
      if (!c) continue;
      const age = (now - w.t) / 900;
      const hue = w.kind === 'miss' ? red : w.kind === 'off' ? saffron : HIT;
      g.globalAlpha = 1 - age ** 2;
      if (w.kind === 'good' && !calm) {
        g.strokeStyle = hue;
        g.lineWidth = 3 * (1 - age);
        g.beginPath();
        g.ellipse(c.x + c.w / 2, Y, c.w * (0.4 + age * 0.6), 10 + age * 16, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.font = `700 ${w.kind === 'miss' ? 18 : 15}px Inter, sans-serif`;
      const half = g.measureText(w.text).width / 2 + 8;
      const x = Math.max(half, Math.min(W - half, c.x + c.w / 2));
      const y = Y - 26 - (calm ? 0 : age * 22);
      g.fillStyle = 'rgba(13,15,19,0.85)';
      g.beginPath();
      g.roundRect(x - half, y - 18, half * 2, 26, 8);
      g.fill();
      g.fillStyle = hue;
      g.fillText(w.text, x, y);
      g.globalAlpha = 1;
    }
  }
  /** A hand seen from above, each numbered fingertip on its key. */
  function drawHand(g, { hand, keys, rest }, col, W, H) {
    const tips = [1, 2, 3, 4, 5].map((f) => ({ f, soft: keys[f] == null, c: col(keys[f] ?? rest[f]) })).filter((t) => t.c);
    if (!tips.length) return;
    const at = (t) => t.c.x + t.c.w / 2;
    const [lo, hi] = [Math.min(...tips.map(at)), Math.max(...tips.map(at))];
    const mid = (lo + hi) / 2;
    const thick = Math.max(14, Math.min(34, tips[0].c.w * 0.5));
    const tipY = H - thick / 2 - 4;
    const palmY = Math.max(26, H - Math.max(110, (hi - lo) * 0.42));
    const half = Math.max(thick, (hi - lo) * 0.3);
    const tone = hand === 'L' ? teal : saffron;
    g.lineCap = 'round';
    g.globalAlpha = 0.88;
    g.strokeStyle = g.fillStyle = '#39332b';
    g.beginPath();
    g.roundRect(mid - half - thick / 2, palmY - 60, half * 2 + thick, 60 + thick * 0.7, thick);
    g.fill();
    for (const t of tips) {
      const side = hi > lo ? (at(t) - mid) / ((hi - lo) / 2) : 0;
      g.lineWidth = t.f === 1 ? thick * 1.1 : thick;
      g.beginPath();
      g.moveTo(mid + side * half, palmY + (t.f === 1 ? -14 : 0));
      g.quadraticCurveTo(mid + side * (half + (hi - lo) * 0.17), (palmY + tipY) / 2, at(t), tipY);
      g.stroke();
    }
    for (const t of tips) {
      g.globalAlpha = t.soft ? 0.55 : 1;
      g.fillStyle = tone;
      g.beginPath();
      g.arc(at(t), tipY, thick / 2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1a1408';
      g.font = `700 ${Math.round(thick * 0.55)}px Inter, sans-serif`;
      g.fillText(t.f, at(t), tipY + thick * 0.2);
    }
    g.globalAlpha = 1;
    g.fillStyle = text;
    g.font = '600 14px Inter, sans-serif';
    g.fillText(hand === 'L' ? 'Left hand' : 'Right hand', Math.max(40, Math.min(W - 40, mid)), Math.max(18, palmY - 8));
  }
  return {
    el,
    draw,
    /** Show a word over a key: kind 'good' | 'off' | 'miss'. */
    say(m, word, kind = 'good') {
      words = words.filter((w) => w.m !== m);
      words.push({ m, text: word, kind, t: performance.now() });
      if (kind === 'miss') alarm = performance.now();
    },
    /** An event's state changed. */
    touch: () => version++,
    /** Large text over the lane, such as the count-in. */
    big: (t = '') => big.textContent !== String(t) && (big.textContent = t),
  };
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
  const fall = kb ? lane(kb, () => events, () => pos, () => prefs().names, null, { moving: () => !!clockPos }) : null;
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
