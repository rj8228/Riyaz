// The theory clock: explore chords and scales as shapes, turn them, hear them.
import { h, clock, keyboard } from '../core/ui.js';
import * as audio from '../core/audio.js';
import * as input from '../core/input.js';
import { QUALITIES, SCALES, PRETTY, mod12, detectChord, camelot, INTERVALS } from '../core/theory.js';

const SHAPES = {
  'Major chord': { steps: QUALITIES[''].steps, why: '4 steps, then 3. Bright, settled.' },
  'Minor chord': { steps: QUALITIES.m.steps, why: '3 steps, then 4. Softer, sadder.' },
  'Dominant 7th': { steps: QUALITIES['7'].steps, why: 'A major triangle plus a 4th corner. It wants to move on.' },
  'Major scale': { steps: SCALES.major, why: 'Whole, whole, half, whole, whole, whole, half.' },
  'Minor scale': { steps: SCALES.minor, why: 'The major scale started from its 6th note.' },
  Pentatonic: { steps: SCALES.pentatonic, why: 'Five notes, no clashes: improvise with these and nothing sounds wrong.' },
  Blues: { steps: SCALES.blues, why: 'Minor pentatonic plus one "blue" note.' },
};

export function render(view) {
  let root = 0;
  let shape = 'Major chord';
  let order = 'chromatic';
  let names = 'western';
  const pcs = () => SHAPES[shape].steps.map((s) => mod12(root + s));
  const clk = clock({ size: 380, lit: pcs(), onPick: (p) => ((root = p), update(true)) });
  const kb = keyboard({ from: 48, to: 84 });
  const title = h('h2');
  const why = h('p.muted');
  const info = h('div.small.muted');
  const detected = h('div.big-note', '–');
  const detLong = h('div.muted');

  const shapeBtns = h('div.pills', Object.keys(SHAPES).map((n) => h('button.pill', { type: 'button', onclick: () => ((shape = n), update(true)) }, n)));
  const orderBtn = h('button.btn.sm', { type: 'button', onclick: () => ((order = order === 'chromatic' ? 'fifths' : 'chromatic'), rebuild()) });
  const namesBtn = h('button.btn.sm', { type: 'button', onclick: () => ((names = names === 'western' ? 'sargam' : 'western'), rebuild()) });
  let clkEl = clk.el;
  let clkApi = clk;
  function rebuild() {
    const n = clock({ size: 380, lit: pcs(), order, names, onPick: (p) => ((root = p), update(true)) });
    clkEl.replaceWith(n.el);
    clkEl = n.el;
    clkApi = n;
    update(false);
  }
  function update(sound) {
    clkApi.set(pcs());
    [...shapeBtns.children].forEach((b) => (b.className = 'pill' + (b.textContent === shape ? ' on' : '')));
    title.textContent = `${PRETTY[root]} ${shape.toLowerCase()}`;
    why.textContent = SHAPES[shape].why;
    orderBtn.textContent = order === 'chromatic' ? 'Show circle of fifths' : 'Show chromatic clock';
    namesBtn.textContent = names === 'western' ? 'Sargam names' : 'Letter names';
    const isChord = shape.includes('chord') || shape.includes('7th');
    const notes = isChord ? SHAPES[shape].steps.map((s) => 60 + root + s - (root > 7 ? 12 : 0)) : [...SCALES[shape === 'Major scale' ? 'major' : shape === 'Minor scale' ? 'minor' : shape === 'Pentatonic' ? 'pentatonic' : 'blues'].map((s) => 60 + root + s), 72 + root];
    kb.target(pcs(), { pcOnly: true });
    info.textContent = shape === 'Major scale' ? `Key of ${PRETTY[root]} major · Camelot ${camelot(root, false)}` : shape === 'Minor scale' ? `Key of ${PRETTY[root]} minor · Camelot ${camelot(root, true)}` : '';
    if (sound) {
      if (isChord) audio.play(notes, { dur: 1.5 });
      else audio.playSequence(notes.map((m) => ({ midi: m, beats: 0.5 })), 120);
    }
  }
  const off = input.on('on', () => {
    const held = input.held();
    if (held.length === 2) {
      const iv = INTERVALS[Math.min(12, held[1] - held[0])];
      detected.textContent = iv.short;
      detLong.textContent = `${iv.name}: ${held[1] - held[0]} steps on the clock`;
    } else if (held.length >= 3) {
      const c = detectChord(held);
      detected.textContent = c ? c.name : '?';
      detLong.textContent = c ? c.long : 'Not a chord I know yet';
      if (c) {
        root = c.root;
        shape = c.quality === 'm' ? 'Minor chord' : c.quality === '7' ? 'Dominant 7th' : 'Major chord';
        clkApi.set([...new Set(held.map(mod12))]);
        title.textContent = c.long;
      }
    } else {
      detected.textContent = PRETTY[mod12(held[0])];
      detLong.textContent = 'Single note';
    }
  });
  view.append(
    h('div', h('h1', 'Theory clock'), h('p.lead', 'The 12 notes on a clock. Every chord and scale is a shape: click a note to move the shape there, or play something and watch it light up.')),
    shapeBtns,
    h('div.row', { style: { alignItems: 'stretch' } },
      h('section.card', { style: { flex: '1 1 380px', alignItems: 'center' } }, clkEl, h('div.row', orderBtn, namesBtn,
        h('button.btn.sm', { type: 'button', onclick: () => ((root = mod12(root + 11)), update(true)) }, 'Turn ←'),
        h('button.btn.sm', { type: 'button', onclick: () => ((root = mod12(root + 1)), update(true)) }, 'Turn →'))),
      h('section.card', { style: { flex: '1 1 300px' } }, title, why, info, h('button.btn', { type: 'button', onclick: () => update(true) }, 'Hear it'),
        h('div.sub', h('div.small.muted', 'You are playing'), detected, detLong),
        h('p.small.muted', 'Turning the clock = transposing. Same shape, new key. In group theory these 12 turns form the cyclic group Z12, the same idea as turning a Rubik\'s cube face in Galois.'))
    ),
    kb.el
  );
  update(false);
  return () => (off(), kb.destroy());
}
