// One lesson: see it (idea + clock), then hear / play / use steps in order.
import { h, add, clock, clear } from '../core/ui.js';
import { lessonById, nextLesson, allLessons } from '../data/lessons.js';
import * as store from '../core/store.js';
import { run } from './exercises.js';
import { parseChord } from '../core/theory.js';
import * as game from '../core/game.js';
import { confetti, sfx } from '../core/fx.js';
import * as input from '../core/input.js';
import { onLeave } from '../core/scope.js';

/** Runs a lesson inside `root`. Resolves with average accuracy. Used by the session too. */
export async function runLesson(root, lesson, { compact = false, onExit = null } = {}) {
  clear(root);
  const steps = lesson.steps;
  const prog = h('div.progress', steps.map(() => h('span')));
  const clk = clock({ size: compact ? 260 : 320, lit: lesson.lit || [], order: lesson.fifths ? 'fifths' : 'chromatic' });
  const left = h('div.card.see', { style: { flex: '1 1 300px', alignItems: 'center' } }, h('div.eyebrow', { style: { alignSelf: 'stretch' } }, 'See it'), clk.el, lesson.chord ? h('div.muted.small', parseChord(lesson.chord).long) : null);
  const box = h('div.card', { style: { flex: '2 1 420px' } });
  add(root,
    h('div.row.between', h('div', h('div.eyebrow', `${lesson.unit.title}`), h('h1', lesson.title)), onExit ? h('button.btn.ghost.sm', { type: 'button', onclick: onExit }, 'Exit') : null),
    h('p.lead', lesson.idea),
    prog,
    h('div.row', { style: { alignItems: 'stretch' } }, left, box)
  );
  let total = 0;
  for (let i = 0; i < steps.length; i++) {
    [...prog.children].forEach((s, k) => (s.className = k < i ? 'done' : k === i ? 'now' : ''));
    clear(box);
    const label = { hear: 'Hear it', find: 'Play it', seq: 'Play it', chord: 'Play it', changes: 'Use it', ear: 'Ear' }[steps[i].type] || 'Step';
    box.appendChild(h('div.eyebrow', `${label} · step ${i + 1} of ${steps.length}`));
    const r = await run(box, steps[i]);
    total += r.accuracy;
  }
  [...prog.children].forEach((s) => (s.className = 'done'));
  const acc = total / steps.length;
  store.update((s) => (s.lessonsDone[lesson.id] = { at: store.today(), accuracy: Math.round(acc * 100) }));
  const stars = game.setStars(lesson.id, acc);
  game.award(20 + stars * 10, `${'★'.repeat(stars)} lesson`);
  if (stars === 3) (confetti(80), sfx('great'));
  if (lesson.chord) store.addReview('chord:' + lesson.chord, `${lesson.chord} chord`);
  else store.addReview('lesson:' + lesson.id, lesson.title);
  return acc;
}

export function render(view, [id]) {
  const lesson = lessonById(id) || nextLesson(store.get().lessonsDone);
  const root = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '20px' } });
  view.appendChild(root);
  runLesson(root, lesson, { onExit: () => (location.hash = '#/path') }).then((acc) => showResult(root, lesson, acc));
}

function showResult(root, lesson, acc) {
  const list = allLessons();
  const next = list[list.findIndex((l) => l.id === lesson.id) + 1];
  clear(root);
  // carry on to the next lesson without a click, unless asked to stay
  let left = 6;
  const line = h('p.lead');
  const go = () => (location.hash = `#/lesson/${next.id}`);
  const stay = () => (clearInterval(timer), offKey?.(), (line.textContent = 'Take your time.'), stayBtn.remove());
  const stayBtn = h('button.btn', { type: 'button', onclick: stay }, 'Stay here');
  const tell = () => (line.textContent = `Next up: ${next.title}. Play any key to start, or wait ${left} s.`);
  let timer, offKey;
  if (next) {
    tell();
    timer = setInterval(() => (--left <= 0 ? go() : tell()), 1000);
    const from = performance.now() + 900;
    offKey = input.on('on', () => performance.now() > from && go());
    onLeave(() => (clearInterval(timer), offKey()));
  }
  root.append(
    h('div.card.hero', { style: { alignItems: 'flex-start' } },
      h('div.eyebrow', 'Lesson complete'),
      h('h1', lesson.title),
      h('div.stars', { style: { fontSize: '32px' } }, [1, 2, 3].map((i) => h('span' + (i <= game.starsFor(acc) ? '' : '.off'), '★'))),
      h('p.lead', `Accuracy ${Math.round(acc * 100)}%. It's added to your reviews so it comes back in a few days.`),
      line,
      h('div.row', next ? h('a.btn.primary', { href: `#/lesson/${next.id}` }, `Next: ${next.title}`) : '', next ? stayBtn : '', h('a.btn', { href: '#/path' }, 'Back to the path'))
    )
  );
}
