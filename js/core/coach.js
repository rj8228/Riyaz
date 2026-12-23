// Listens to how something is played (not just which notes) and says so in plain words:
// is the timing steady, do chord fingers land together, is one finger too quiet.
import { h, clear } from './ui.js';
import { PRETTY, mod12 } from './theory.js';

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** steady | slowing | rushing | uneven, from the last few gaps between notes; null = too few. */
export function timingOf(hits, last = 9) {
  const run = hits.slice(-last);
  if (run.length < 5) return null;
  // seconds per beat, so long and short notes compare fairly
  const gaps = run.slice(1).map((x, i) => (x.t - run[i].t) / run[i].beats);
  const mid = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
  if (gaps.some((g) => g > mid * 2.5)) return 'pausing';
  const half = gaps.length >> 1;
  const drift = avg(gaps.slice(-half)) / avg(gaps.slice(0, half));
  if (drift > 1.15) return 'slowing';
  if (drift < 0.87) return 'rushing';
  return avg(gaps.map((g) => Math.abs(g - mid))) / mid < 0.12 ? 'steady' : 'uneven';
}

export function coach() {
  const hits = []; // { t, beats, notes: [{ m, v, t, midi }] }
  const chips = h('div.coach-chips');
  const IDLE = 'Listening for timing and touch.';
  const tip = h('div.coach-tip', IDLE);
  const el = h('div.coach', { 'aria-live': 'polite' }, h('span.eyebrow', 'Coach'), tip, chips);
  const spread = (x) => Math.max(...x.notes.map((n) => n.t)) - Math.min(...x.notes.map((n) => n.t));
  const quiet = (x) => {
    const real = x.notes.filter((n) => n.midi);
    if (real.length < 3) return null;
    const s = [...real].sort((a, b) => a.v - b.v);
    return s[1].v - s[0].v >= 14 ? s[0].m : null;
  };
  const WORDS = { steady: ['Steady', 'good'], slowing: ['Slowing down', ''], rushing: ['Speeding up', ''], uneven: ['A little uneven', ''], pausing: ['Stop and start', ''] };
  return {
    el,
    say: (text) => (tip.textContent = text || IDLE),
    /** One event was played correctly. notes: [{ m, v, t (ms), midi }] */
    hit(beats, notes) {
      const x = { t: Math.min(...notes.map((n) => n.t)), beats, notes };
      hits.push(x);
      clear(chips);
      const chip = (text, cls) => chips.appendChild(h('span.chip' + (cls === 'good' ? '.teal' : '.gold'), text));
      const t = timingOf(hits);
      if (t) chip(...WORDS[t]);
      if (notes.length > 1) {
        const ms = Math.round(spread(x));
        chip(ms <= 40 ? 'Fingers together' : `Fingers ${ms} ms apart`, ms <= 40 ? 'good' : '');
        const q = quiet(x);
        if (q != null) chip(`${PRETTY[mod12(q)]} is quiet`, '');
      }
    },
    /** One thing to work on after a whole piece, or praise if there's nothing to fix. */
    advice(accuracy) {
      if (accuracy < 0.8) return 'Slow right down. Look at the next note before you move.';
      const chords = hits.filter((x) => x.notes.length > 1);
      const count = {};
      chords.map(quiet).filter((m) => m != null).forEach((m) => (count[mod12(m)] = (count[mod12(m)] || 0) + 1));
      const weak = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
      if (chords.length > 1 && avg(chords.map(spread)) > 60) return 'Shape the whole chord in the air first, then drop all the fingers together.';
      if (weak && weak[1] >= Math.max(2, chords.length / 2)) return `The ${PRETTY[weak[0]]} keeps coming out quiet. Press that finger a little more firmly.`;
      const t = timingOf(hits, 16);
      if (t === 'slowing') return 'You slowed down towards the end. Start slower, so the end matches the start.';
      if (t === 'rushing') return 'You sped up as you went. Count "1, 2, 3, 4" out loud to hold it back.';
      if (t === 'pausing') return 'Right notes, with a stop in the middle. Play slower and keep moving.';
      if (t === 'uneven') return 'Right notes. Now make the gaps between them the same size.';
      return accuracy >= 0.99 ? 'Clean and steady.' : 'Nearly clean. Steady timing.';
    },
    reset: () => ((hits.length = 0), clear(chips)),
  };
}
