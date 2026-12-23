// A course: every piece in order, and where you are in it.
import { h, add } from '../core/ui.js';
import * as store from '../core/store.js';
import { COURSES } from '../data/book.js';

/** The first piece on the main road that isn't learned yet. */
export function nextPiece(course = COURSES.classical) {
  const { pieces: done, from } = store.get().book;
  const at = Math.max(0, course.road.findIndex((p) => p.id === from));
  const open = (p) => !done[p.id]?.done;
  return course.road.slice(at).find(open) || course.road.find(open) || course.road.at(-1);
}

export function render(view, [which]) {
  const course = COURSES[which] || COURSES.classical;
  const mine = store.get().book.pieces;
  const next = nextPiece(course);
  const learned = course.road.filter((p) => mine[p.id]?.done).length;
  add(view,
    h('div', h('div.eyebrow', course.name), h('h1', course.title), h('p.lead', 'Ferdinand Beyer\'s Op. 101 has taught beginners since the 1850s. Every numbered piece is here, on real sheet music, followed by first concert pieces, a sonatina and a sonata movement.')),
    h('section.card.hero',
      h('div.row.between',
        h('div', h('div.eyebrow', learned ? 'Carry on' : 'Start here'), h('h2', next.title), h('p.muted', next.focus)),
        h('div.row', h('a.btn', { href: '#/level' }, 'Too easy? Find my level'), h('a.btn.primary', { href: `#/piece/${next.id}` }, learned ? 'Continue' : 'Start'))
      ),
      h('div.meter', h('i', { style: { width: (learned / course.road.length) * 100 + '%' } })),
      h('div.small.muted', `${learned} of ${course.road.length} pieces learned`)
    ),
    h('section.card',
      h('h3', 'How to practise each piece'),
      h('p.muted', 'Right hand alone, left hand alone, hands together with the music waiting for you, then in time with the beat. Each step starts by itself when the last one is good enough. To train your reading, turn off Falling notes, Key lights and Note names one at a time. For more of a test, turn on Challenge.'),
      h('div.row', h('a.btn.sm', { href: '#/read' }, 'Sight-reading trainer'), h('a.btn.sm', { href: '#/warmup' }, 'Warm-up'))
    ),
    ...course.chapters.map((ch, ci) => {
      const n = ch.pieces.filter((p) => mine[p.id]?.done).length;
      const here = ch.pieces.some((p) => p.id === next.id);
      return h('details.card.chapter', { open: here },
        h('summary', h('span', h('b', `${ci + 1} · ${ch.title}`), h('span.small.muted', ch.blurb)), h('span.chip' + (n === ch.pieces.length ? '.teal' : n ? '.gold' : ''), `${n} of ${ch.pieces.length}`)),
        h('div.pieces', ch.pieces.map((p) =>
          h('a.piece' + (mine[p.id]?.done ? '.done' : p.id === next.id ? '.now' : ''), { href: `#/piece/${p.id}` },
            h('b', p.title), h('span.small.muted', p.focus), mine[p.id]?.done ? h('span.small', `Learned · best ${mine[p.id].best}%`) : null)
        ))
      );
    }),
    h('p.small.muted', 'Beyer is transcribed from the public-domain Edition Peters print. Sources and licences are in the books folder on GitHub.')
  );
}
