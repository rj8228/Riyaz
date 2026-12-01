// Mix lab (preview): load two tracks, see key, BPM and whether they mix harmonically.
// The Camelot wheel is the circle of fifths from the Theory clock.
import { h, clear, clock, toast } from '../core/ui.js';
import { analyse } from '../core/analysis.js';
import { mixCompatible, mod12, PRETTY, scalePcs } from '../core/theory.js';
import { localFiles } from './song.js';

export function render(view) {
  const decks = [null, null];
  const deckEls = [h('section.card.deck', { style: { flex: '1 1 300px' } }), h('section.card.deck', { style: { flex: '1 1 300px' } })];
  const verdict = h('div.card', { style: { flex: '1 1 340px', alignItems: 'center' } });
  const players = [];
  function drawDeck(i) {
    const el = clear(deckEls[i]);
    const d = decks[i];
    const inp = h('input', { type: 'file', accept: 'audio/*', class: 'hidden' });
    inp.addEventListener('change', async () => {
      const f = inp.files[0];
      if (!f) return;
      decks[i] = { name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f), a: null };
      drawDeck(i);
      try {
        decks[i].a = await analyse(f);
        localFiles.set('file-mix' + i, { name: decks[i].name, file: f, url: decks[i].url, analysis: decks[i].a });
      } catch {
        toast("Couldn't read that file", 'bad');
      }
      drawDeck(i);
      drawVerdict();
    });
    el.append(h('div.row.between', h('span.small.muted', `Deck ${'AB'[i]}`), h('button.btn.sm', { type: 'button', onclick: () => inp.click() }, d ? 'Change track' : 'Load a track')), inp);
    if (!d) return el.append(h('p.muted', 'Load an audio file from your device.'));
    const audioEl = h('audio', { src: d.url, controls: true, style: { width: '100%' } });
    audioEl.preservesPitch = false; // DJ-style: speed changes pitch, like a turntable
    players[i] = audioEl;
    const rate = h('input', { type: 'range', min: 0.9, max: 1.1, step: 0.001, value: 1, oninput: (e) => ((audioEl.playbackRate = +e.target.value), (rateLbl.textContent = d.a ? `${(d.a.bpm * audioEl.playbackRate).toFixed(1)} BPM` : '')) });
    const rateLbl = h('span.small.muted', d.a ? `${d.a.bpm} BPM` : '');
    el.append(
      h('h3', d.name),
      d.a ? h('div.row', h('span.chip.gold', d.a.key.name), h('span.chip', `Camelot ${d.a.key.camelot}`), h('span.chip', `${d.a.bpm} BPM`)) : h('p.muted', 'Analysing…'),
      audioEl,
      h('div.row', h('span.small.muted', 'Pitch / tempo'), rate, rateLbl)
    );
  }
  function drawVerdict() {
    clear(verdict);
    const [a, b] = decks.map((d) => d?.a);
    verdict.appendChild(h('div.eyebrow', { style: { alignSelf: 'stretch' } }, 'Will they mix?'));
    const lit = a ? scalePcs(a.key.root, a.key.minor ? 'minor' : 'major').slice(0, 1).concat(a.key.root) : [];
    const lit2 = b ? [b.key.root] : [];
    verdict.appendChild(clock({ size: 300, lit: a ? [a.key.root] : [], secondary: lit2, order: 'fifths' }).el);
    if (!a || !b) return verdict.appendChild(h('p.muted', 'Load a track in both decks.'));
    const ok = mixCompatible(a.key.camelot, b.key.camelot);
    const bpmRatio = b.bpm / a.bpm;
    verdict.append(
      h('h3', { style: { color: ok ? 'var(--teal)' : 'var(--saffron)' } }, ok ? `${a.key.camelot} → ${b.key.camelot}: a smooth harmonic mix` : `${a.key.camelot} → ${b.key.camelot}: keys clash`),
      h('p.small.muted', { style: { textAlign: 'center' } }, ok ? 'Neighbours on the circle of fifths share all but one note.' : 'Try a track one step away on the wheel, or the same number with the other letter.'),
      h('p.small.muted', { style: { textAlign: 'center' } }, Math.abs(bpmRatio - 1) < 0.08 ? `Tempo: nudge deck B by ${((1 / bpmRatio - 1) * 100).toFixed(1)}% to match ${a.bpm} BPM.` : `Tempos are far apart (${a.bpm} vs ${b.bpm} BPM).`)
    );
    void lit;
  }
  drawDeck(0);
  drawDeck(1);
  drawVerdict();
  view.append(
    h('div.row', h('h1', 'Mix lab'), h('span.tag', 'Preview')),
    h('p.lead', 'The DJ\'s Camelot wheel is the circle of fifths from the Theory clock. Load two tracks to see their key and tempo, and whether they mix well.'),
    h('div.row', { style: { alignItems: 'stretch' } }, ...deckEls),
    verdict,
    h('p.small.muted', 'Key and tempo are estimated in your browser and can be off on some tracks, especially half or double tempo. Coming later: phrase counting, beat-synced loops and playing keys over a track.')
  );
  return () => players.forEach((p) => p?.pause());
}
export { mod12, PRETTY };
