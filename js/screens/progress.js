// Your progress: this session beside the last one, how sessions have gone, and each piece's
// first try against its latest.
import { h, svg, add } from '../core/ui.js';
import * as store from '../core/store.js';
import * as log from '../core/log.js';
import { onLeave } from '../core/scope.js';

const when = (t) => new Date(t).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const pct = (x) => (x == null ? '–' : `${Math.round(x)}%`);
const mins = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);

export function download() {
  const url = URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' }));
  h('a', { href: url, download: `riyaz-backup-${store.today()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function render(view) {
  const all = log.sessions();
  const now = all.at(-1),
    before = all.at(-2);
  add(view, h('div', h('div.eyebrow', 'Progress'), h('h1', 'How you are improving'), h('p.lead', now ? `Latest session: ${when(now.at)}${before ? `, compared with ${when(before.at)}` : ''}.` : 'Nothing has been played in this browser yet. Every browser keeps its own progress, so practise in the same one each time. To bring progress over, download a backup in the other browser and restore it here in Settings.')));
  if (!now) return;

  const tile = (name, value, get, { up = true, unit = '', near = 1 } = {}) => {
    const a = get(now),
      b = before && get(before);
    let note = 'first session';
    let cls = '';
    if (before && (a == null || b == null)) note = 'nothing to compare yet';
    else if (before) {
      const d = Math.round(a) - Math.round(b);
      const same = Math.abs(d) < near;
      note = same ? 'same as last time' : `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}${unit} ${d > 0 ? 'more' : 'less'} than last time`;
      if (!same && up !== null) cls = d > 0 === up ? '.good' : '.worse';
    }
    return h('div.card.tile', h('span.small.muted', name), h('b', value), h('span.small' + cls, note));
  };
  const mix = log.mixups(now.mix);
  add(view,
    h('div.tiles',
      tile('Right notes', pct(now.acc), (x) => x.acc, { unit: ' points' }),
      tile('On the beat', pct(now.onBeat), (x) => x.onBeat, { unit: ' points' }),
      tile('Too early', pct(now.rush), (x) => x.rush, { up: false, unit: ' points' }),
      tile('Most in a row', now.best || '–', (x) => x.best || null),
      tile('Time playing', mins(now.secs), (x) => x.secs / 60, { up: null, unit: ' min' })
    ),
    mix.length ? h('p.muted', `Most mixed up: ${mix.map((m) => `${m.got} for ${m.want} (${m.count})`).join(', ')}.`) : null
  );

  const recent = all.slice(-20);
  if (all.length > 1)
    add(view, h('div.grid', chart('Right notes, by session', recent, (x) => x.acc), chart('Notes on the beat, by session', recent, (x) => x.onBeat)));

  const byPiece = new Map();
  for (const r of store.get().diary) if (r.right + r.slips >= 10) byPiece.has(r.id) ? byPiece.get(r.id).push(r) : byPiece.set(r.id, [r]);
  const table = (heads, rows) => h('div.table', h('table', h('thead', h('tr', heads.map((x) => h('th', x)))), h('tbody', rows)));
  add(view,
    h('section.card', h('h3', 'Sessions'),
      table(['When', 'What you played', 'Time', 'Right', 'On the beat', 'In a row'],
        [...all].reverse().map((x) => h('tr', h('td', when(x.at)), h('td', x.parts.map((p) => p.title).join(', ')), h('td', mins(x.secs)), h('td', pct(x.acc)), h('td', pct(x.onBeat)), h('td', x.best || '–'))))),
    h('section.card', h('h3', 'Pieces: first try and latest'),
      table(['Piece', 'Times', 'Right notes', 'On the beat', 'Best in time'],
        [...byPiece].reverse().map(([id, rs]) => {
          rs.sort((a, b) => a.s - b.s);
          const [a, b] = [log.sum([rs[0]]), log.sum([rs.at(-1)])];
          const pair = (x, y) => (rs.length > 1 ? `${pct(x)} → ${pct(y)}` : pct(y));
          const beat = rs.filter((r) => r.timed).map((r) => log.sum([r]).onBeat);
          const best = rs.filter((r) => r.pct != null).sort((x, y) => y.pct - x.pct)[0];
          return h('tr', h('td', h('a', { href: `#/${id}` }, rs[0].title)), h('td', rs.length), h('td', pair(a.acc, b.acc)), h('td', beat.length > 1 ? `${pct(beat[0])} → ${pct(beat.at(-1))}` : pct(beat[0])), h('td', best ? `${best.pct}%${best.tempo ? ` at ${best.tempo}% speed` : ''}` : '–'));
        }))),
    h('section.card', h('h3', 'Keep it safe'),
      h('p.muted', 'Your sessions are saved in this browser, on this computer. Download a backup now and then. To see them in another browser or on your phone, restore the backup there from Settings.'),
      h('div.row', h('button.btn.sm', { type: 'button', onclick: download }, 'Download backup'), h('a.btn.sm.ghost', { href: '#/settings' }, 'Restore in Settings'))),
    all.some((x) => x.parts.some((p) => p.rebuilt)) ? h('p.small.muted', 'The sessions of 23 December were rebuilt from a recording of the notes, so their numbers are close, not exact.') : null
  );
}

/** One line over sessions, 0 to 100%. Sessions without a value are left out. */
function chart(title, list, get) {
  const data = list.filter((x) => get(x) != null);
  const el = h('section.card.chart', h('h3', title));
  if (data.length < 2) return add(el, h('p.muted', 'This needs two sessions with a beat to compare.')), el;
  const box = h('div.plot');
  const tip = h('div.plot-tip.hidden');
  el.append(box);
  const H = 180,
    L = 40,
    R = 44,
    T = 12,
    B = 26;
  const low = Math.max(0, Math.floor((Math.min(...data.map(get)) - 5) / 20) * 20);
  const draw = () => {
    const W = box.clientWidth;
    if (!W) return;
    const x = (i) => L + (i * (W - L - R)) / (data.length - 1);
    const y = (v) => T + ((100 - v) / (100 - low)) * (H - T - B);
    const g = svg('svg', { width: W, height: H, role: 'img', 'aria-label': `${title}: ${data.map((d) => pct(get(d))).join(', ')}` });
    for (let v = low; v <= 100; v += 20) {
      g.append(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid-line' }));
      const t = svg('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' });
      t.textContent = `${v}%`;
      g.append(t);
    }
    const day = (d) => new Date(d.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    [[0, 'start'], [data.length - 1, 'end']].forEach(([i, a]) => {
      const t = svg('text', { x: x(i), y: H - 6, 'text-anchor': a, class: 'axis' });
      t.textContent = day(data[i]);
      g.append(t);
    });
    const cross = svg('line', { y1: T, y2: H - B, class: 'cross', visibility: 'hidden' });
    g.append(cross, svg('polyline', { points: data.map((d, i) => `${x(i)},${y(get(d))}`).join(' '), class: 'plot-line' }));
    data.forEach((d, i) => g.append(svg('circle', { cx: x(i), cy: y(get(d)), r: 4.5, class: 'plot-dot' })));
    const end = svg('text', { x: x(data.length - 1) + 9, y: y(get(data.at(-1))) + 4, class: 'plot-end' });
    end.textContent = pct(get(data.at(-1)));
    g.append(end);
    g.addEventListener('pointermove', (e) => {
      const px = e.clientX - g.getBoundingClientRect().left;
      const i = Math.max(0, Math.min(data.length - 1, Math.round(((px - L) / (W - L - R)) * (data.length - 1))));
      cross.setAttribute('x1', x(i));
      cross.setAttribute('x2', x(i));
      cross.setAttribute('visibility', 'visible');
      tip.replaceChildren(h('b', pct(get(data[i]))), h('span', when(data[i].at)));
      tip.classList.remove('hidden');
      tip.style.left = Math.max(0, Math.min(W - 150, x(i) - 75)) + 'px';
    });
    g.addEventListener('pointerleave', () => (cross.setAttribute('visibility', 'hidden'), tip.classList.add('hidden')));
    box.replaceChildren(g, tip);
  };
  const size = new ResizeObserver(draw);
  size.observe(box);
  onLeave(() => size.disconnect());
  return el;
}
