// Small DOM helpers and the shared visual components: keyboard, 12-note clock,
// ukulele chord diagram, pitch meter.
import { PRETTY, SARGAM, mod12, midiToName } from './theory.js';
import * as input from './input.js';

/** h('div.card#id', {onclick}, children...) */
export function h(tag, attrs, ...kids) {
  const [, name = 'div', rest = ''] = /^([a-z0-9-]*)(.*)$/i.exec(tag);
  const el = document.createElement(name || 'div');
  rest.replace(/([.#])([\w-]+)/g, (_, t, v) => (t === '.' ? el.classList.add(v) : (el.id = v)));
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    kids.unshift(attrs);
    attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
/** Like el.append(), but skips null and false so optional parts can be left out. */
export function add(el, ...kids) {
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
export const $ = (sel, root = document) => root.querySelector(sel);
export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}
export function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const k of kids.flat()) if (k != null) el.appendChild(typeof k === 'string' ? document.createTextNode(k) : k);
  return el;
}
export function toast(msg, kind = '') {
  const t = h('div.toast' + (kind ? '.' + kind : ''), msg);
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => (t.classList.remove('show'), setTimeout(() => t.remove(), 300)), 2600);
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ keyboard */
const MIN_KEY = 32; // px per white key
const isBlack = (m) => [1, 3, 6, 8, 10].includes(mod12(m));

/**
 * An on-screen piano. Shows held notes live, highlights targets and marks hits/misses.
 * On narrow screens the keys keep a tappable width: the piano shows part of the range,
 * follows the lit notes, and gets buttons to move lower or higher.
 * opts: { from, to, labels: 'name'|'qwerty'|'none', interactive }
 */
export function keyboard({ from = 48, to = 72, labels = 'name', interactive = true } = {}) {
  const inner = h('div.keys');
  const wrap = h('div.kbd', inner);
  const keys = new Map();
  const whites = [];
  for (let m = from; m <= to; m++) if (!isBlack(m)) whites.push(m);
  const W = 100 / whites.length;
  inner.style.minWidth = whites.length * MIN_KEY + 'px';
  whites.forEach((m, i) => {
    const k = h('div.key.white', { 'data-m': m, style: { left: i * W + '%', width: W + '%' } }, h('span.lbl'));
    keys.set(m, k);
    inner.appendChild(k);
  });
  for (let m = from; m <= to; m++) {
    if (!isBlack(m)) continue;
    const i = whites.indexOf(m - 1);
    if (i < 0) continue;
    const k = h('div.key.black', { 'data-m': m, style: { left: (i + 1) * W - W * 0.31 + '%', width: W * 0.62 + '%' } }, h('span.lbl'));
    keys.set(m, k);
    inner.appendChild(k);
  }
  const setLabels = (mode) =>
    keys.forEach((k, m) => {
      const l = k.querySelector('.lbl');
      l.textContent = mode === 'name' ? (mod12(m) === 0 ? midiToName(m) : isBlack(m) ? '' : PRETTY[mod12(m)]) : mode === 'qwerty' ? input.keyLabel(m) : '';
    });
  setLabels(labels);

  if (interactive) {
    const active = new Map();
    wrap.addEventListener('pointerdown', (e) => {
      const k = e.target.closest('.key');
      if (!k) return;
      e.preventDefault();
      const m = +k.dataset.m;
      active.set(e.pointerId, m);
      input.press(m, 90, 'screen');
      wrap.setPointerCapture?.(e.pointerId);
    });
    const up = (e) => {
      const m = active.get(e.pointerId);
      if (m != null) input.release(m, 'screen');
      active.delete(e.pointerId);
    };
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', up);
  }
  const offOn = input.on('on', (m) => keys.get(m)?.classList.add('down'));
  const offOff = input.on('off', (m) => keys.get(m)?.classList.remove('down'));

  // moving around when only part of the range fits
  const move = (dir) => wrap.scrollBy({ left: dir * 7 * MIN_KEY, behavior: 'smooth' });
  const nav = h('div.kbd-nav.hidden',
    h('button.btn.sm', { type: 'button', onclick: () => move(-1) }, '← Lower'),
    h('button.btn.sm', { type: 'button', onclick: () => move(1) }, 'Higher →')
  );
  const el = h('div.kbd-wrap', nav, wrap);
  let placed = false;
  let wanted = [];
  const show = (notes, first = false) => {
    const ks = notes.map((m) => keys.get(m)).filter(Boolean);
    if (!ks.length || inner.offsetWidth <= wrap.clientWidth) return;
    const lo = Math.min(...ks.map((k) => k.offsetLeft)),
      hi = Math.max(...ks.map((k) => k.offsetLeft + k.offsetWidth));
    if (!first && lo >= wrap.scrollLeft && hi <= wrap.scrollLeft + wrap.clientWidth) return;
    // too wide for the screen: keep the right hand in view
    const left = hi - lo > wrap.clientWidth ? hi - wrap.clientWidth + MIN_KEY / 2 : (lo + hi - wrap.clientWidth) / 2;
    wrap.scrollTo({ left, behavior: first ? 'instant' : 'smooth' });
  };
  const sizes = new ResizeObserver(() => {
    if (!wrap.clientWidth) return;
    nav.classList.toggle('hidden', inner.offsetWidth <= wrap.clientWidth + 1);
    if (!placed) show(wanted.length ? wanted : [60, 67].filter((m) => keys.has(m)), true);
    placed = true;
  });
  sizes.observe(wrap);

  const api = {
    el,
    /** Light up target notes. pcOnly: light every octave of those pitch classes. */
    target(notes = [], { pcOnly = false, cls = 'target' } = {}) {
      keys.forEach((k, m) => k.classList.toggle(cls, pcOnly ? notes.map(mod12).includes(mod12(m)) : notes.includes(m)));
      if (cls !== 'target' || pcOnly || !notes.length) return;
      wanted = notes;
      if (placed) show(notes);
    },
    flash(m, cls = 'hit', ms = 350) {
      const k = keys.get(m);
      if (!k) return;
      k.classList.add(cls);
      setTimeout(() => k.classList.remove(cls), ms);
    },
    labels: setLabels,
    keyEl: (m) => keys.get(m),
    /** Finger numbers on the keys: [{ m, f, hand: 'R'|'L', soft, soon }]. soon: where the hand goes next. */
    fingers(list = []) {
      inner.querySelectorAll('.fing').forEach((x) => x.remove());
      for (const { m, f, hand, soft, soon } of list) keys.get(m)?.appendChild(h('span.fing' + (hand === 'L' ? '.left' : '') + (soon ? '.soon' : soft ? '.soft' : ''), String(f)));
    },
    /** Put something directly above the keys (the falling notes). */
    lane: (node) => el.insertBefore(node, wrap),
    destroy() {
      offOn();
      offOff();
      sizes.disconnect();
    },
  };
  return api;
}

/* ------------------------------------------------------------------ clock */
/**
 * The clock of 12 notes. lit = pitch classes to light; shape is drawn as a polygon.
 * onPick(pc) when a note is clicked. order 'chromatic' or 'fifths'.
 */
export function clock({ size = 320, lit = [], order = 'chromatic', names = 'western', onPick = null, accent = 'var(--saffron)', secondary = [] } = {}) {
  const c = size / 2,
    r = size * 0.36,
    lr = size * 0.455;
  const seq = order === 'fifths' ? Array.from({ length: 12 }, (_, i) => mod12(i * 7)) : Array.from({ length: 12 }, (_, i) => i);
  const posOf = (p, rr) => {
    const i = seq.indexOf(p);
    const a = (i * 30 * Math.PI) / 180;
    return [c + rr * Math.sin(a), c - rr * Math.cos(a)];
  };
  const root = svg('svg', { viewBox: `0 0 ${size} ${size}`, width: '100%', class: 'clock', role: 'img', 'aria-label': 'Clock of 12 notes' });
  root.style.maxWidth = size + 'px';
  root.appendChild(svg('circle', { cx: c, cy: c, r, fill: 'none', stroke: 'var(--line)', 'stroke-width': 2 }));
  const shapes = svg('g');
  const dots = svg('g');
  root.append(shapes, dots);
  const label = (p) => (names === 'sargam' ? SARGAM[p] : PRETTY[p]);
  function draw(litNow, sec = []) {
    clear(shapes);
    clear(dots);
    const poly = (list, color, fillOp) => {
      if (list.length < 2) return;
      const ordered = [...list].sort((a, b) => seq.indexOf(a) - seq.indexOf(b));
      shapes.appendChild(
        svg('polygon', {
          points: ordered.map((p) => posOf(p, r).join(',')).join(' '),
          fill: color,
          'fill-opacity': fillOp,
          stroke: color,
          'stroke-width': 2.5,
          'stroke-linejoin': 'round',
        })
      );
    };
    poly(sec, 'var(--teal)', 0.12);
    poly(litNow, accent, 0.2);
    for (let p = 0; p < 12; p++) {
      const on = litNow.includes(p);
      const on2 = sec.includes(p);
      const [x, y] = posOf(p, r);
      const [lx, ly] = posOf(p, lr);
      const g = svg('g', { class: 'clk-note' + (onPick ? ' pick' : ''), 'data-pc': p });
      g.appendChild(svg('circle', { cx: x, cy: y, r: on ? 7 : on2 ? 6 : 4, fill: on ? accent : on2 ? 'var(--teal)' : 'var(--line2)' }));
      g.appendChild(svg('circle', { cx: lx, cy: ly, r: size * 0.05, fill: 'transparent' }));
      const t = svg('text', { x: lx, y: ly, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': size * 0.05, fill: on ? accent : on2 ? 'var(--teal)' : 'var(--muted)', 'font-weight': on ? 700 : 500 }, label(p));
      g.appendChild(t);
      if (onPick) g.addEventListener('click', () => onPick(p));
      dots.appendChild(g);
    }
  }
  draw(lit, secondary);
  return { el: root, set: (l, s = []) => draw(l, s) };
}

/* ------------------------------------------------------------------ ukulele chord diagram */
/** frets: array of 4 numbers for G C E A strings (0 = open, -1 = muted) */
export function ukeDiagram(name, frets, fingers = []) {
  const W = 110,
    H = 152,
    x0 = 20,
    y0 = 42,
    sx = 23,
    sy = 24;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'uke', role: 'img', 'aria-label': `${name} chord on ukulele` });
  s.appendChild(svg('text', { x: W / 2, y: 15, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: 'var(--text)' }, name));
  s.appendChild(svg('rect', { x: x0 - 1, y: y0 - 3, width: sx * 3 + 2, height: 4, fill: 'var(--text)' }));
  for (let i = 0; i < 4; i++) s.appendChild(svg('line', { x1: x0 + i * sx, y1: y0, x2: x0 + i * sx, y2: y0 + sy * 4, stroke: 'var(--muted)', 'stroke-width': 1.5 }));
  for (let f = 1; f <= 4; f++) s.appendChild(svg('line', { x1: x0, y1: y0 + f * sy, x2: x0 + 3 * sx, y2: y0 + f * sy, stroke: 'var(--line2)', 'stroke-width': 1.5 }));
  frets.forEach((f, i) => {
    const x = x0 + i * sx;
    if (f === 0) s.appendChild(svg('circle', { cx: x, cy: y0 - 12, r: 4, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.5 }));
    else if (f > 0) {
      s.appendChild(svg('circle', { cx: x, cy: y0 + (f - 0.5) * sy, r: 8, fill: 'var(--saffron)' }));
      if (fingers[i]) s.appendChild(svg('text', { x, y: y0 + (f - 0.5) * sy, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 10, 'font-weight': 700, fill: '#1A1408' }, String(fingers[i])));
    }
  });
  ['G', 'C', 'E', 'A'].forEach((n, i) => s.appendChild(svg('text', { x: x0 + i * sx, y: H - 4, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--muted)' }, n)));
  return s;
}

/* ------------------------------------------------------------------ pitch trace */
/** A scrolling pitch line: target notes (grey) vs the singer (gold). */
export function pitchTrace({ low = 45, high = 72, width = 600, height = 180 } = {}) {
  const cv = h('canvas.trace', { width, height });
  const g = cv.getContext('2d');
  const pts = [];
  let target = null;
  const y = (m) => height - ((m - low) / (high - low)) * height;
  function draw() {
    g.clearRect(0, 0, width, height);
    g.font = '11px Inter, sans-serif';
    for (let m = Math.ceil(low); m <= high; m++) {
      const pcN = mod12(m);
      if (![0, 2, 4, 5, 7, 9, 11].includes(pcN)) continue;
      g.fillStyle = pcN === 0 ? 'rgba(242,238,230,.18)' : 'rgba(242,238,230,.06)';
      g.fillRect(0, y(m), width, 1);
      if (pcN === 0 || pcN === 7) {
        g.fillStyle = '#7d8390';
        g.fillText(midiToName(m), 4, y(m) - 3);
      }
    }
    if (target != null) {
      g.fillStyle = 'rgba(92,194,181,.25)';
      g.fillRect(0, y(target + 0.5), width, y(target - 0.5) - y(target + 0.5));
    }
    g.strokeStyle = '#F0A83C';
    g.lineWidth = 3;
    g.beginPath();
    let pen = false;
    pts.forEach((p, i) => {
      const x = width - (pts.length - i) * 3;
      if (p == null) return void (pen = false);
      if (!pen) g.moveTo(x, y(p));
      else g.lineTo(x, y(p));
      pen = true;
    });
    g.stroke();
  }
  return {
    el: cv,
    push(m) {
      pts.push(m);
      if (pts.length > width / 3) pts.shift();
      draw();
    },
    setTarget(m) {
      target = m;
      draw();
    },
    setRange(l, hh) {
      low = l;
      high = hh;
      draw();
    },
  };
}

/** Big friendly feedback line under an exercise. */
export function feedback(el, text, kind = '') {
  el.className = 'feedback ' + kind;
  el.textContent = text;
}
