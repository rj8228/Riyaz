// Which finger plays which note. The book prints some finger numbers; the rest are worked
// out here by finding the easiest path for the hand between them.
import { mod12, midiToName } from './theory.js';

const WHITE = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];
const isBlack = (m) => WHITE[mod12(m)] % 1 !== 0;
/** Place on the keyboard, counted in white keys; mirrored for the left hand. */
const place = (m, hand) => (hand === 'L' ? -1 : 1) * (Math.floor(m / 12) * 7 + WHITE[mod12(m)]);

/** Every way to put k fingers on k keys, lowest finger first. */
const CHOICES = [1, 2, 3, 4, 5].map((k) => {
  const out = [];
  const add = (list, from) => {
    if (list.length === k) return out.push(list);
    for (let f = from; f <= 5; f++) add([...list, f], f + 1);
  };
  add([], 1);
  return out;
});

/** How awkward a grip is on its own: stretches, and short fingers on black keys. */
function grip(keys, fs) {
  let c = 0;
  for (let i = 1; i < fs.length; i++) {
    const stretch = keys[i].p - keys[i - 1].p - (fs[i] - fs[i - 1]);
    c += stretch < 0 ? -stretch * 2 : stretch * (fs[i - 1] === 1 ? 0.35 : 0.8);
  }
  keys.forEach((k, i) => {
    if (k.black && fs[i] === 1) c += 1;
    if (k.black && fs[i] === 5) c += 0.6;
    if (fs[i] === 4) c += 0.1;
    if (k.finger && k.finger !== fs[i]) c += 100;
  });
  return c;
}
/** How awkward it is to go from one grip to the next. */
function travel(a, fa, b, fb, rest) {
  const base = (keys, fs) => keys.reduce((s, k, i) => s + k.p - (fs[i] - 1), 0) / keys.length;
  let c = Math.abs(base(b, fb) - base(a, fa));
  if (a.length === 1 && b.length === 1) {
    const [x, y, f, g] = [a[0].p, b[0].p, fa[0], fb[0]];
    if (x === y) return f === g ? 0 : 1.5;
    if (f === g) c += rest ? 0.5 : 3;
    const up = y > x;
    // passing the thumb under, or a finger over it
    if (up && g === 1 && f > 1 && f < 5 && y - x <= 2) c = 1.6 + (b[0].black ? 1 : 0);
    else if (!up && f === 1 && g > 1 && g < 5 && x - y <= 2) c = 1.6 + (a[0].black ? 1 : 0);
    else if (up !== g > f && f !== g) c += 3; // fingers crossing for no reason
    else if (f === 1 || g === 1) c = Math.min(c, 0.4 + c * 0.6);
  }
  return rest ? c * 0.6 : c;
}

/** Give every note of one hand a finger: sets n.f. The book's own numbers always win. */
export function fingerHand(steps, hand) {
  const rows = steps
    .map((s) => {
      const notes = s.notes.filter((n) => n.hand === hand);
      if (!notes.length || notes.length > 5) return null;
      const keys = notes.map((n) => ({ n, p: place(n.m, hand), black: isBlack(n.m), finger: /^[1-5]$/.test(n.finger) ? +n.finger : 0 })).sort((a, b) => a.p - b.p);
      return { t: s.t, end: s.t + Math.max(...notes.map((n) => n.dur)), keys };
    })
    .filter(Boolean);
  let prev = null;
  const back = [];
  rows.forEach((r, i) => {
    const opts = CHOICES[r.keys.length - 1];
    const from = [];
    const cost = opts.map((fs) => {
      const own = grip(r.keys, fs);
      if (!i) return from.push(-1), own;
      const q = rows[i - 1];
      const rest = r.t - q.end > 0.2;
      let best = Infinity,
        at = 0;
      CHOICES[q.keys.length - 1].forEach((fq, j) => {
        const c = prev[j] + travel(q.keys, fq, r.keys, fs, rest);
        if (c < best) (best = c), (at = j);
      });
      from.push(at);
      return best + own;
    });
    back.push(from);
    prev = cost;
  });
  if (!rows.length) return;
  let j = prev.indexOf(Math.min(...prev));
  for (let i = rows.length - 1; i >= 0; i--) {
    const fs = CHOICES[rows[i].keys.length - 1][j];
    rows[i].keys.forEach((k, x) => ((k.n.f = k.finger || fs[x])));
    j = back[i][j];
  }
}

/**
 * Where the hand sits, and when it moves: [{ from, to, keys: { finger: midi } }], in steps.
 * A new place starts when a finger is needed on a different key, or has to cross another.
 */
export function positions(steps, hand) {
  const out = [];
  let cur = null;
  const dir = hand === 'L' ? -1 : 1;
  steps.forEach((s, i) => {
    const notes = s.notes.filter((n) => n.hand === hand && n.f);
    if (!notes.length) return;
    const clash = cur && notes.some((n) => Object.entries(cur.keys).some(([f, m]) => (+f === n.f) !== (m === n.m) || (+f - n.f) * (m - n.m) * dir < 0));
    if (!cur || clash) out.push((cur = { from: i, to: i, keys: {} }));
    cur.to = i;
    for (const n of notes) cur.keys[n.f] = n.m;
  });
  for (const p of out) p.rest = fill(p.keys, hand);
  return out;
}
/** Fingers a place doesn't use rest on the white keys beside the others. */
function fill(keys, hand) {
  const dir = hand === 'L' ? -1 : 1;
  const step = (m, d) => {
    do m += d;
    while (isBlack(m));
    return m;
  };
  const rest = {};
  const get = (f) => keys[f] ?? rest[f];
  const free = (m) => ![...Object.values(keys), ...Object.values(rest)].includes(m);
  const used = Object.keys(keys).map(Number);
  for (let f = Math.min(...used) - 1; f >= 1; f--) rest[f] = step(get(f + 1), -dir);
  for (let f = Math.min(...used) + 1; f <= 5; f++) {
    if (keys[f]) continue;
    const m = step(get(f - 1), dir);
    const above = used.filter((x) => x > f).map((x) => keys[x])[0];
    if (free(m) && (above == null || (above - m) * dir > 0)) rest[f] = m;
    else rest[f] = get(f - 1); // no room: hidden below
  }
  for (const f of Object.keys(rest)) if (Object.values(keys).includes(rest[f]) || Object.entries(rest).some(([g, m]) => +g < +f && m === rest[f])) delete rest[f];
  return rest;
}
export const thumbOf = (p) => p.keys[1] ?? p.rest[1];
/** "thumb on B4" or, if the thumb has no place, the lowest finger that has. */
export function placeWords(p) {
  const t = thumbOf(p);
  if (t != null) return `thumb on ${midiToName(t)}`;
  const f = Math.min(...Object.keys(p.keys).map(Number));
  return `finger ${f} on ${midiToName(p.keys[f])}`;
}
