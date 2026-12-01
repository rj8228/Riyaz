import { h } from '../core/ui.js';
import { UNITS, nextLesson } from '../data/lessons.js';
import * as store from '../core/store.js';

export function render(view) {
  const done = store.get().lessonsDone;
  const next = nextLesson(done);
  view.append(
    h('div', h('h1', 'Your path'), h('p.lead', 'Each lesson: see it on the clock, hear it, play it, use it. Do them in order, or jump to anything that looks useful.')),
    ...UNITS.map((u, ui) => {
      const n = u.lessons.filter((l) => done[l.id]).length;
      return h('section.card',
        h('div.row.between', h('div', h('div.eyebrow', `Unit ${ui + 1}`), h('h2', u.title), h('p.muted', u.blurb)), h('span.chip' + (n === u.lessons.length ? '.teal' : n ? '.gold' : ''), `${n} of ${u.lessons.length} done`)),
        h('div.list', u.lessons.map((l) =>
          h('a.item' + (l.id === next.id ? '.sel' : ''), { href: `#/lesson/${l.id}` },
            h('b', l.title),
            h('span.small.muted', l.idea.split('. ')[0] + '.'),
            h('span.small', done[l.id] ? `Done · ${done[l.id].accuracy}%` : l.id === next.id ? 'Up next' : ''),
            h('span.btn.sm' + (l.id === next.id ? '.primary' : ''), done[l.id] ? 'Again' : 'Start')
          )
        ))
      );
    }),
    h('section.card', h('div.eyebrow', 'Coming next'), h('p.muted', 'Unit 4 Rhythm and reading · Unit 5 Progressions in any key · Unit 6 Mixing and phrasing (ties into the Mix lab).'))
  );
}
