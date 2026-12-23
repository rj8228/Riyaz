// Fix a mistake while it is fresh: go back a couple of notes and play that small piece
// cleanly twice before carrying on, so the wrong version never becomes a habit.
import * as store from './store.js';

export const fixing = () => store.get().settings.notes.fix;
const CLEAN = 2; // clean plays in a row that count as fixed
const TRIES = 6; // then move on; frustration doesn't teach either

/** For music that waits. Ask next() where to go after each step is played. */
export function fixer(length) {
  let d = null;
  const api = {
    get on() {
      return !!d;
    },
    /** Practise steps from..to until clean. */
    start(from, to) {
      d = { from: Math.max(0, from), to: Math.min(length - 1, to), clean: 0, tries: 0, bad: false };
      return { i: d.from, say: `Let's fix that now. Play these ${d.to - d.from + 1} again, twice with no slip.`, loop: d };
    },
    /** Step i is done; slipped: a wrong note came first. Returns { i: next step, say, loop }. */
    next(i, slipped) {
      if (!d) return slipped && fixing() && length > 1 ? api.start(i - 2, i + 1) : { i: i + 1 };
      d.bad ||= slipped;
      if (i < d.to) return { i: i + 1 };
      d.tries++;
      d.clean = d.bad ? 0 : d.clean + 1;
      d.bad = false;
      const over = d.clean >= CLEAN || d.tries >= TRIES;
      const out = over
        ? { i: d.to + 1, say: d.clean >= CLEAN ? 'Fixed. Carry on.' : 'Good work. That spot needs more time, so come back to it later.', fixed: true, from: d.from }
        : { i: d.from, say: d.clean ? 'Clean. Once more.' : 'Again, slower. Find the next key before you press.', loop: d };
      if (over) d = null;
      return out;
    },
  };
  return api;
}
