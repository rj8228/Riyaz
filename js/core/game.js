// Progress you can feel: XP, levels, a daily goal, badges, high scores and weak-spot stats.
import * as store from './store.js';
import { confetti, pop, sfx } from './fx.js';
import { toast } from './ui.js';

const s = () => store.get();
function ensure(st) {
  st.xp ??= 0;
  st.xpDays ??= {}; // date → xp
  st.badges ??= {}; // id → date
  st.highs ??= {}; // game → best score
  st.stats ??= { notes: {}, chords: {}, changes: {} };
  st.stars ??= {}; // lessonId → 1..3
}
store.update(ensure);

export const DAILY_GOAL = 120;
/** Level n needs 100·n·(n+1)/2 XP in total: 100, 300, 600, 1000… */
export const levelFor = (xp) => {
  let n = 0;
  while (100 * ((n + 1) * (n + 2)) / 2 <= xp) n++;
  return n + 1;
};
export const xpForLevel = (lvl) => (100 * (lvl - 1) * lvl) / 2;
export function levelInfo() {
  const xp = s().xp;
  const lvl = levelFor(xp);
  const from = xpForLevel(lvl),
    to = xpForLevel(lvl + 1);
  return { xp, lvl, into: xp - from, need: to - from, title: TITLES[Math.min(TITLES.length - 1, lvl - 1)] };
}
const TITLES = ['Beginner', 'Key finder', 'Chord curious', 'Steady hands', 'Groove keeper', 'Song builder', 'Ear opener', 'Jam starter', 'Riyazi', 'Ustad in training'];
export const xpToday = () => s().xpDays[store.today()] || 0;

/** Award XP with a floating "+N XP"; celebrates level-ups and the daily goal. */
export function award(amount, reason = '') {
  amount = Math.round(amount);
  if (amount <= 0) return;
  const before = levelFor(s().xp);
  const goalBefore = xpToday() >= DAILY_GOAL;
  store.update((st) => {
    st.xp += amount;
    st.xpDays[store.today()] = (st.xpDays[store.today()] || 0) + amount;
  });
  pop(`+${amount} XP${reason ? ' · ' + reason : ''}`, { cls: 'xp' });
  const after = levelFor(s().xp);
  if (after > before) {
    setTimeout(() => {
      confetti(140);
      sfx('level');
      toast(`Level ${after}: ${TITLES[Math.min(TITLES.length - 1, after - 1)]}!`, 'good');
    }, 400);
  } else if (!goalBefore && xpToday() >= DAILY_GOAL) {
    setTimeout(() => {
      confetti(100);
      sfx('great');
      toast('Daily goal reached. That is a real riyaz.', 'good');
    }, 400);
  }
  checkBadges();
}

/** Stars for a result: 3 at 95%+, 2 at 80%+, 1 otherwise. */
export const starsFor = (acc) => (acc >= 0.95 ? 3 : acc >= 0.8 ? 2 : 1);
export function setStars(id, acc) {
  const st = starsFor(acc);
  store.update((x) => (x.stars[id] = Math.max(x.stars[id] || 0, st)));
  return st;
}
export function setHigh(game, score) {
  const prev = s().highs[game] || 0;
  if (score > prev) {
    store.update((x) => (x.highs[game] = score));
    return true;
  }
  return false;
}

/* ---------------------------------------------------------------- weak spots */
const bump = (map, key, ok) => {
  const e = (map[key] ??= { hit: 0, miss: 0 });
  ok ? e.hit++ : e.miss++;
};
let pending = null;
const saveSoon = () => {
  clearTimeout(pending);
  pending = setTimeout(() => store.update(() => {}), 1500);
};
export function recordNote(pc, ok) {
  bump(s().stats.notes, pc, ok);
  saveSoon();
}
export function recordChord(name, ok) {
  bump(s().stats.chords, name, ok);
  saveSoon();
}
export function recordChange(from, to, ok) {
  if (from === to) return;
  bump(s().stats.changes, `${from}>${to}`, ok);
  saveSoon();
}
/** The items that trip Raj up most (min 3 tries, by miss rate). */
export function weakSpots(n = 3) {
  const out = [];
  const st = s().stats;
  for (const [kind, map] of [['chord', st.chords], ['change', st.changes]])
    for (const [k, v] of Object.entries(map)) {
      const tries = v.hit + v.miss;
      if (tries >= 3 && v.miss / tries > 0.25) out.push({ kind, key: k, rate: v.miss / tries, tries });
    }
  return out.sort((a, b) => b.rate - a.rate).slice(0, n);
}

/* ---------------------------------------------------------------- badges */
export const BADGES = [
  { id: 'first-note', name: 'First note', desc: 'Finish your first lesson', test: (x) => Object.keys(x.lessonsDone).length >= 1 },
  { id: 'unit1', name: 'Home base', desc: 'Finish Unit 1', test: (x) => ['u1l1', 'u1l2', 'u1l3'].every((l) => x.lessonsDone[l]) },
  { id: 'triangles', name: 'Triangle tamer', desc: 'Learn C, F, G and Am', test: (x) => ['u2l1', 'u2l2', 'u2l3'].every((l) => x.lessonsDone[l]) },
  { id: 'streak3', name: 'Three in a row', desc: '3-day streak', test: () => store.streak() >= 3 },
  { id: 'streak7', name: 'Week of riyaz', desc: '7-day streak', test: () => store.streak() >= 7 },
  { id: 'goal', name: 'Goal getter', desc: 'Reach the daily goal', test: () => xpToday() >= DAILY_GOAL },
  { id: 'perfect', name: 'Flawless', desc: 'Three stars on a lesson', test: (x) => Object.values(x.stars).some((v) => v >= 3) },
  { id: 'rain50', name: 'Rainmaker', desc: '50 combo in Note Rain', test: (x) => (x.highs.rainCombo || 0) >= 50 },
  { id: 'echo8', name: 'Parrot', desc: 'Echo an 8-note phrase', test: (x) => (x.highs.echo || 0) >= 8 },
  { id: 'jam', name: 'First jam', desc: 'Jam for a full minute', test: (x) => (x.highs.jamSecs || 0) >= 60 },
  { id: 'singer', name: 'Found my range', desc: 'Measure your vocal range', test: (x) => x.voice.low != null },
  { id: 'song', name: 'Song climber', desc: 'Reach stage 4 on any song', test: (x) => Object.values(x.songProgress).some((p) => (p.stage || 0) >= 3) },
  { id: 'lvl5', name: 'Level 5', desc: 'Reach level 5', test: (x) => levelFor(x.xp) >= 5 },
];
export function checkBadges() {
  const x = s();
  const fresh = BADGES.filter((b) => !x.badges[b.id] && b.test(x));
  if (!fresh.length) return;
  store.update((st) => fresh.forEach((b) => (st.badges[b.id] = store.today())));
  fresh.forEach((b, i) =>
    setTimeout(() => {
      toast(`Badge unlocked: ${b.name}`, 'good');
      sfx('great');
    }, 900 + i * 1200)
  );
}
