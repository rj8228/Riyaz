// Free play: noodle around; the app names notes, intervals and chords as you go.
import { h, keyboard, clock } from '../core/ui.js';
import * as input from '../core/input.js';
import { noteView } from '../core/notes.js';
import { detectChord, mod12, PRETTY, INTERVALS, midiToName } from '../core/theory.js';

export function render(view) {
  const kb = keyboard({ from: 36, to: 84, labels: 'name' });
  const clk = clock({ size: 260, lit: [] });
  const big = h('div.big-note', '–');
  const sub = h('div.muted', 'Play anything');
  const history = h('div.pills');
  let last = null;
  // what you play, written down as you go: notes struck together share a place
  const written = [];
  const notes = noteView(null, [], {});
  let lastAt = 0;
  const write = (m) => {
    const t = performance.now();
    if (t - lastAt < 80 && written.length) written.at(-1).notes.push(m);
    else written.push({ notes: [m], beats: 1 });
    lastAt = t;
    if (written.length > 32) written.splice(0, 16);
    notes.append(written);
  };
  const show = () => {
    const held = input.held();
    clk.set([...new Set(held.map(mod12))]);
    if (!held.length) return;
    if (held.length === 1) {
      big.textContent = midiToName(held[0]);
      sub.textContent = 'Single note';
    } else if (held.length === 2) {
      const d = held[1] - held[0];
      const iv = INTERVALS[Math.min(12, d)];
      big.textContent = iv.short;
      sub.textContent = `${iv.name} (${d} steps)`;
    } else {
      const c = detectChord(held);
      big.textContent = c ? c.name : held.map((m) => PRETTY[mod12(m)]).join(' ');
      sub.textContent = c ? c.long : 'Not a chord I know';
      if (c && c.name !== last) {
        last = c.name;
        history.prepend(h('span.chip.gold', c.name));
        while (history.children.length > 12) history.lastChild.remove();
      }
    }
  };
  const offs = [input.on('on', write), input.on('on', () => setTimeout(show, 30)), input.on('off', show)];
  const labelSel = h('select', { onchange: (e) => kb.labels(e.target.value), style: { width: 'auto' } }, h('option', { value: 'name' }, 'Note names'), h('option', { value: 'qwerty' }, 'Computer keys'), h('option', { value: 'none' }, 'No labels'));
  view.append(
    h('div.row.between', h('div', h('h1', 'Free play'), h('p.lead', 'Noodle around. Riyaz names every note, interval and chord you play.')), labelSel),
    h('div.row', { style: { alignItems: 'stretch' } },
      h('section.card', { style: { flex: '1 1 260px', alignItems: 'center' } }, clk.el),
      h('section.card', { style: { flex: '2 1 320px' } }, big, sub, h('div.small.muted', 'Chords you played'), history, h('p.small.muted', 'Computer keys: A W S E D F T G Y H U J K = C to C. Z / X shift the octave.'))
    ),
    h('div.row.between', h('span.small.muted', 'Written down as you play'), notes.tools),
    notes.el,
    kb.el
  );
  return () => (offs.forEach((f) => f()), notes.destroy(), kb.destroy());
}
