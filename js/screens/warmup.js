// Warm-up: short pieces, one after another, with no clicks. Clean playing climbs the
// ladder in data/lessons.js; slips bring the same piece back once.
import { h, clear, sleep } from '../core/ui.js';
import * as store from '../core/store.js';
import * as game from '../core/game.js';
import { run } from './exercises.js';
import { LADDER } from '../data/lessons.js';
import { onLeave, whileHere } from '../core/scope.js';
import { confetti, sfx } from '../core/fx.js';

const ROUNDS = 8;

export function render(view) {
  const bar = h('div.progress', Array.from({ length: ROUNDS }, () => h('span')));
  const say = h('p.lead', 'Play what you see. The next piece starts by itself, so your hands can stay on the keys.');
  const card = h('section.card');
  view.append(h('div', h('div.eyebrow', 'Warm-up'), h('h1', 'Wake up your fingers'), say), bar, card);
  play();

  async function play() {
    let at = Math.max(0, Math.min(LADDER.length - ROUNDS + 2, store.get().warmup - 2));
    let again = false;
    let total = 0;
    for (let r = 0; r < ROUNDS; r++) {
      [...bar.children].forEach((s, k) => (s.className = k < r ? 'done' : k === r ? 'now' : ''));
      const piece = LADDER[at % LADDER.length];
      clear(card);
      card.appendChild(h('div.eyebrow', `${r + 1} of ${ROUNDS} · ${piece.title}`));
      const res = await run(card, { type: 'events', events: piece.events, prompt: piece.tip });
      total += res.accuracy;
      const repeat = !res.skipped && res.accuracy < 0.85 && !again;
      if (!repeat) at++;
      again = repeat;
      const coming = r + 1 === ROUNDS ? '' : repeat ? ' Same one again.' : ` Next: ${LADDER[at % LADDER.length].title}.`;
      say.textContent = (res.advice || '') + coming;
      if (res.accuracy >= 0.85) store.update((s) => (s.warmup = Math.max(s.warmup, Math.min(at, LADDER.length))));
      await whileHere(sleep(500));
    }
    [...bar.children].forEach((s) => (s.className = 'done'));
    const acc = total / ROUNDS;
    game.award(15 + Math.round(acc * 15), 'warm-up');
    if (acc >= 0.9) confetti(80);
    sfx('great');
    clear(card);
    let left = 8;
    const line = h('p.lead');
    const go = () => (location.hash = '#/songs');
    const tell = () => (line.textContent = `Warmed up: ${Math.round(acc * 100)}% of your notes were right. Songs open in ${left} s.`);
    tell();
    const timer = setInterval(() => (--left <= 0 ? go() : tell()), 1000);
    onLeave(() => clearInterval(timer));
    card.append(line, h('div.row', h('a.btn.primary', { href: '#/songs' }, 'Pick a song'), h('button.btn', { type: 'button', onclick: () => (clearInterval(timer), clear(card), play()) }, 'Another round')));
  }
}
