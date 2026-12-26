// Everything Raj does is remembered on this device (localStorage).
const KEY = 'riyaz.v1';

const defaults = () => ({
  instrument: 'piano',
  settings: { volume: 0.6, echo: true, sessionMinutes: 15, spotifyClientId: '', notes: { staff: true, fall: true, names: true, lights: true, fix: true, hard: false, fingers: true } },
  book: { at: null, tempo: 70, from: null, pieces: {} }, // from: where the level test placed you; pieces: id → { stage, best, done, streak }
  reading: { level: 0, lines: 0, slow: {} }, // slow: note → seconds to read it, averaged
  warmup: 0, // how far through the warm-up ladder
  voice: { low: null, high: null }, // MIDI range
  lessonsDone: {}, // id → { at, accuracy }
  reviews: {}, // itemId → { box, due, label }
  sessions: [], // { date, minutes, steps, accuracy }
  diary: [], // every practice session, piece by piece (core/log.js)
  songs: [], // user songs (chord sheets)
  songProgress: {}, // songId → { stage, level }
  streak: { count: 0, last: null },
  xp: 0,
  xpDays: {}, // date → xp
  badges: {}, // id → date
  highs: {}, // game → best score
  stats: { notes: {}, chords: {}, changes: {} },
  stars: {}, // lessonId → 1..3
});

let state = load();
const subs = new Set();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    return raw ? deepMerge(defaults(), raw) : defaults();
  } catch {
    return defaults();
  }
}
function deepMerge(a, b) {
  for (const k of Object.keys(b)) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') deepMerge(a[k], b[k]);
    else a[k] = b[k];
  }
  return a;
}
export const get = () => state;
export function update(fn) {
  fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  subs.forEach((s) => s(state));
}
export const subscribe = (fn) => (subs.add(fn), () => subs.delete(fn));
export function exportJson() {
  return JSON.stringify(state, null, 2);
}
export function importJson(text) {
  const data = JSON.parse(text);
  update((s) => Object.assign(s, deepMerge(defaults(), data)));
}
export function reset() {
  update((s) => Object.assign(s, defaults()));
}

/** A date n days from today as YYYY-MM-DD, in the user's own time zone. */
const dateOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (n = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return dateOf(d);
};
export const today = () => day();

/** Record a finished session and update the streak. */
export function logSession(minutes, steps, accuracy) {
  update((s) => {
    const d = today();
    s.sessions.push({ date: d, minutes, steps, accuracy });
    if (s.streak.last !== d) {
      const y = day(-1);
      s.streak.count = s.streak.last === y ? s.streak.count + 1 : 1;
      s.streak.last = d;
    }
  });
}
/**
 * Minutes practised on each day: date → minutes. Daily sessions and the diary can cover the
 * same playing, so a day takes the larger of the two. Fewer than ten notes is not practice.
 */
function practised() {
  const add = (o, d, n) => ((o[d] = (o[d] || 0) + n), o);
  const days = state.sessions.reduce((o, x) => add(o, x.date, x.minutes), {});
  const notes = {},
    mins = {};
  for (const r of state.diary) {
    const d = dateOf(new Date(r.s));
    add(notes, d, r.right + r.slips);
    add(mins, d, r.secs / 60);
  }
  for (const d in mins) if (notes[d] >= 10) days[d] = Math.max(days[d] || 0, mins[d]);
  return days;
}
export function minutesThisMonth() {
  const m = today().slice(0, 7);
  return Math.round(Object.entries(practised()).reduce((a, [d, n]) => a + (d.startsWith(m) ? n : 0), 0));
}
/** Days in a row with practice, up to today, or up to yesterday if today has none yet. */
export function streak() {
  const days = practised();
  let n = 0;
  for (let k = days[day()] ? 0 : -1; days[day(k)]; k--) n++;
  const s = state.streak;
  return Math.max(n, s.last === today() || s.last === day(-1) ? s.count : 0);
}

// Spaced repetition (Leitner boxes: 1, 2, 4, 8, 16 days)
const GAPS = [0, 1, 2, 4, 8, 16];
export function addReview(id, label) {
  update((s) => {
    if (!s.reviews[id]) s.reviews[id] = { box: 1, due: today(), label };
  });
}
export function gradeReview(id, ok) {
  update((s) => {
    const r = s.reviews[id];
    if (!r) return;
    r.box = ok ? Math.min(5, r.box + 1) : 1;
    r.due = day(GAPS[r.box]);
  });
}
export const dueReviews = () =>
  Object.entries(state.reviews)
    .filter(([, r]) => r.due <= today())
    .map(([id, r]) => ({ id, ...r }));
