// Find my level: short openings from the course, each harder than the last, until one is too hard.
import { h, add, clear } from '../core/ui.js';
import * as store from '../core/store.js';
import * as input from '../core/input.js';
import { ROAD, pieceById } from '../data/book.js';
import { open } from './piece.js';
import { onLeave, whileHere } from '../core/scope.js';
import { confetti } from '../core/fx.js';

const TESTS = ['002-v04', '013', '022', '032', '045', '055', '065', '078', '090', '100'];
const PASS = 0.8;

export async function render(view) {
  let last = -1; // the hardest one passed
  for (let k = 0; k < TESTS.length; k++) {
    const piece = pieceById(TESTS[k]);
    clear(view);
    const heading = h('div.play-title',
      h('div', h('div.eyebrow', `Find my level · ${k + 1} of ${TESTS.length}`), h('h1', piece.title), h('p.muted.small', k ? 'That was good. This one is harder.' : 'Play each opening in time. The test stops when one is too hard, and the course starts from there.')),
      h('a.btn.sm.ghost', { href: '#/book' }, 'Leave the test')
    );
    let close;
    const score = await whileHere(new Promise((done, fail) => {
      open(view, piece, { heading, probe: { bars: 8, tempo: 70, done } }).then((c) => (close = c), fail);
    }));
    close?.();
    if (score < PASS) break;
    last = k;
  }
  const start = last < 0 ? ROAD[0] : ROAD[ROAD.findIndex((p) => p.id === TESTS[last]) + 1];
  store.update((s) => (s.book.from = start.id));
  if (last >= 0) confetti(90);
  clear(view);
  add(view,
    h('div', h('div.eyebrow', 'Find my level'), h('h1', `Start at ${start.title}`), h('p.lead', start.focus)),
    h('section.card',
      h('p', last < 0 ? 'The first opening is still tricky in time, so the start of the book is the right place.' : `You passed ${last + 1} of ${TESTS.length}. The hardest was ${pieceById(TESTS[last]).title}.`),
      h('p.muted', 'Play any key to open it. You can take the test again whenever the course feels too easy.'),
      h('div.row', h('a.btn.primary', { href: `#/piece/${start.id}` }, 'Open it'), h('a.btn', { href: '#/book' }, 'See the whole course'))
    )
  );
  const at = performance.now() + 1500;
  onLeave(input.on('on', () => performance.now() > at && (location.hash = `#/piece/${start.id}`)));
}
