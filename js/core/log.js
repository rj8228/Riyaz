// The practice diary: what was played, how accurately and how well in time, so sessions
// can be compared. One record per piece (or lesson, song…) per session.
import * as store from './store.js';
import { PRETTY, mod12 } from './theory.js';

const GAP = 10 * 60e3; // ten minutes without a note starts a new session
export const ON_BEAT = 95; // ms either side of the beat that count as "on the beat"
const KEEP = 3000; // records

let cur = null,
  prev = 0, // time of the last note
  run = 0,
  timer = null;

const flush = () => (clearTimeout(timer), (timer = null), cur && store.update(() => {}));
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => document.hidden && flush());

function record() {
  const now = Date.now();
  const list = store.get().diary;
  const id = location.hash.replace(/^#\//, '');
  const last = list.at(-1);
  if (cur !== last || !cur || cur.id !== id || now - cur.end > GAP) {
    const s = last && now - last.end < GAP ? last.s : now;
    cur = list.find((x) => x.s === s && x.id === id);
    if (cur) list.push(...list.splice(list.indexOf(cur), 1)); // keep the current one last
    else list.push((cur = { s, id, title: document.querySelector('#view h1')?.textContent || id, secs: 0, right: 0, slips: 0, timed: 0, beat: 0, early: 0, late: 0, off: 0, best: 0, mix: {} }));
    if (list.length > KEEP) list.splice(0, list.length - KEEP);
    run = 0;
    prev = now;
  }
  cur.secs += Math.min(10, (now - prev) / 1000); // long pauses are not practice
  prev = cur.end = now;
  timer ??= setTimeout(flush, 1500);
  return cur;
}
/** A right note. off: milliseconds from the beat (negative = early), when there is a beat. */
export function hit(off = null) {
  const r = record();
  r.right++;
  r.best = Math.max(r.best, ++run);
  if (off == null) return;
  r.timed++;
  r.off += Math.abs(off);
  r[Math.abs(off) <= ON_BEAT ? 'beat' : off < 0 ? 'early' : 'late']++;
}
/** A wrong note, or a missed one when `played` is null. Call once per slip, not per key press. */
export function slip(want, played = null) {
  const r = record();
  r.slips++;
  run = 0;
  if (played == null || mod12(played) === mod12(want)) return;
  const k = `${mod12(want)}>${mod12(played)}`;
  r.mix[k] = (r.mix[k] || 0) + 1;
}
/** A run played through in time: remember the score and the speed. */
export function result(pct, tempo) {
  const r = record();
  if (pct >= (r.pct || 0)) Object.assign(r, { pct, tempo });
}

/** Add up records into one summary. */
export function sum(list) {
  const t = { secs: 0, right: 0, slips: 0, timed: 0, beat: 0, early: 0, late: 0, off: 0, best: 0, mix: {} };
  for (const r of list) {
    for (const k of ['secs', 'right', 'slips', 'timed', 'beat', 'early', 'late', 'off']) t[k] += r[k] || 0;
    t.best = Math.max(t.best, r.best || 0);
    for (const [k, n] of Object.entries(r.mix || {})) t.mix[k] = (t.mix[k] || 0) + n;
  }
  t.acc = t.right + t.slips ? (100 * t.right) / (t.right + t.slips) : null;
  t.onBeat = t.timed ? (100 * t.beat) / t.timed : null;
  t.rush = t.timed ? (100 * t.early) / t.timed : null;
  return t;
}
/** Sessions, oldest first: { at, parts, ...summary }. */
export function sessions() {
  const by = new Map();
  for (const r of store.get().diary) by.has(r.s) ? by.get(r.s).push(r) : by.set(r.s, [r]);
  return [...by].map(([at, parts]) => ({ at, parts, ...sum(parts) })).filter((x) => x.right + x.slips >= 10).sort((a, b) => a.at - b.at);
}
/** The commonest mix-ups, as "E played as F". */
export const mixups = (mix, n = 3) =>
  Object.entries(mix)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, count]) => ({ want: PRETTY[k.split('>')[0]], got: PRETTY[k.split('>')[1]], count }));
