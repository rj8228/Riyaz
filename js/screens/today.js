import { h, clock } from '../core/ui.js';
import * as store from '../core/store.js';
import { UNITS, nextLesson } from '../data/lessons.js';
import { todaysPlan, unlockedSongs } from './plan.js';
import { parseChord } from '../core/theory.js';

export function render(view) {
  const s = store.get();
  const plan = todaysPlan();
  const mins = plan.steps.reduce((a, x) => a + x.mins, 0);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const doneToday = s.sessions.some((x) => x.date === store.today());
  const month = store.minutesThisMonth();
  const done = s.lessonsDone;
  const lesson = nextLesson(done);
  const instName = { piano: 'Piano', uke: 'Ukulele', voice: 'Voice' }[s.instrument];

  const first = !Object.keys(done).length && !s.sessions.length;
  view.append(
    h('header.row.between', { style: { alignItems: 'flex-end' } },
      h('div', h('div.muted', new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })), h('h1', `${greet}, Raj`)),
      h('div.row', h('div.stat', h('b', String(store.streak())), h('span', 'day streak')), h('div.stat', h('b', { style: { color: 'var(--text)' } }, month >= 60 ? `${Math.floor(month / 60)}h ${month % 60}m` : `${month}m`), h('span', 'this month')))
    ),
    first ? h('div.banner', 'Welcome! Plug in your MIDI keyboard (Chrome or Edge), or use the on-screen keys or computer keys A to L. Switch instrument at the top left. Your progress stays on this device.') : null,
    h('section.card.hero',
      h('div.row.between',
        h('div', h('div.eyebrow', `${doneToday ? 'Done today · ' : ''}Today's riyaz · ${instName} · ${mins} min`), h('h2', { style: { fontSize: '28px', marginTop: '6px' } }, plan.title)),
        h('a.btn.primary', { href: '#/session' }, doneToday ? 'Practise again' : 'Start riyaz')
      ),
      h('ol.steps', plan.steps.map((st, i) => h('li' + (i === 1 && !doneToday ? '.now' : doneToday ? '.done' : ''), h('span.t', `${i + 1} · ${st.mins} min`), h('b', st.name), h('span.small.muted', st.desc))))
    ),
    h('div.grid',
      pathCard(done, lesson),
      clockCard(lesson),
      songsCard()
    )
  );
}

function pathCard(done, lesson) {
  const ui = UNITS.findIndex((u) => u.lessons.some((l) => l.id === lesson.id));
  return h('section.card',
    h('div.row.between', h('h3', 'Your path'), h('a.small', { href: '#/path' }, 'Open')),
    h('div.muted.small', `Unit ${ui + 1} of 6 · ${UNITS[ui].title}`),
    h('div.progress', [0, 1, 2, 3, 4, 5].map((i) => h('span' + (i < ui ? '.done' : i === ui ? '.now' : '')))),
    h('div.list.small',
      UNITS[ui].lessons.map((l) => h('a', { href: `#/lesson/${l.id}`, style: { color: done[l.id] ? 'var(--teal)' : l.id === lesson.id ? 'var(--text)' : 'var(--muted)' } }, `${done[l.id] ? 'Done' : l.id === lesson.id ? 'Now' : 'Next'} · ${l.title}`))
    )
  );
}
function clockCard(lesson) {
  const lit = lesson.lit || [0, 4, 7];
  return h('section.card', { style: { alignItems: 'center' } },
    h('div.row.between', { style: { alignSelf: 'stretch' } }, h('h3', 'Clock of 12'), h('a.small', { href: '#/clock' }, 'Explore')),
    clock({ size: 190, lit }).el,
    h('div.small.muted', { style: { textAlign: 'center' } }, lesson.chord ? `${parseChord(lesson.chord).long}: a shape on the clock. Turn the clock and the same shape works in every key.` : 'Every scale and chord is a shape on this clock.')
  );
}
function songsCard() {
  const songs = unlockedSongs().sort((a, b) => b.ready - a.ready).slice(0, 4);
  return h('section.card',
    h('div.row.between', h('h3', 'Songs'), h('a.small', { href: '#/songs' }, 'All songs')),
    h('div.list', songs.map((x) => h('a.sub.row.between', { href: `#/song/${x.id}`, style: { color: 'var(--text)', padding: '12px', flexWrap: 'nowrap' } }, h('span', x.title), h('span.small', { style: { color: x.ready ? 'var(--teal)' : 'var(--muted)' } }, x.ready ? 'Ready' : 'Locked'))))
  );
}
