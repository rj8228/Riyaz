// Riyaz: app shell, router and device status.
import * as input from './core/input.js';
import * as audio from './core/audio.js';
import * as store from './core/store.js';
import * as mic from './core/mic.js';
import * as spotify from './core/spotify.js';
import { h, svg, clear } from './core/ui.js';
import * as game from './core/game.js';
import { leave } from './core/scope.js';

const ROUTES = {
  '': () => import('./screens/today.js'),
  session: () => import('./screens/session.js'),
  path: () => import('./screens/path.js'),
  lesson: () => import('./screens/lesson.js'),
  clock: () => import('./screens/clock.js'),
  play: () => import('./screens/freeplay.js'),
  songs: () => import('./screens/songs.js'),
  song: () => import('./screens/song.js'),
  voice: () => import('./screens/voice.js'),
  uke: () => import('./screens/uke.js'),
  mix: () => import('./screens/mix.js'),
  progress: () => import('./screens/progress.js'),
  settings: () => import('./screens/settings.js'),
  games: () => import('./screens/games.js'),
  jam: () => import('./screens/jam.js'),
  book: () => import('./screens/book.js'),
  piece: () => import('./screens/piece.js'),
  read: () => import('./screens/read.js'),
  level: () => import('./screens/level.js'),
  warmup: () => import('./screens/warmup.js'),
};

const NAV = {
  piano: [
    ['', 'Today'],
    ['warmup', 'Warm-up'],
    ['book', 'Classical course'],
    ['read', 'Sight-reading'],
    ['path', 'Path & lessons'],
    ['clock', 'Theory clock'],
    ['songs', 'Songs'],
    ['games', 'Games'],
    ['jam', 'Jam'],
    ['play', 'Free play'],
    ['progress', 'Progress'],
    '-',
    ['voice', 'Voice training'],
    ['mix', 'Mix lab'],
    ['settings', 'Settings'],
  ],
  uke: [
    ['', 'Today'],
    ['uke', 'Strum & sing'],
    ['songs', 'Songs'],
    ['games', 'Games'],
    ['clock', 'Theory clock'],
    '-',
    ['voice', 'Voice training'],
    ['mix', 'Mix lab'],
    ['settings', 'Settings'],
  ],
  voice: [
    ['', 'Today'],
    ['voice', 'Voice training'],
    ['songs', 'Songs'],
    ['games', 'Games'],
    ['clock', 'Theory clock'],
    '-',
    ['mix', 'Mix lab'],
    ['settings', 'Settings'],
  ],
};

// The phone tab bar: four main places per instrument, and More for the rest.
const TABS = {
  piano: [['', 'Today'], ['path', 'Path'], ['songs', 'Songs'], ['games', 'Games']],
  uke: [['', 'Today'], ['uke', 'Strum'], ['songs', 'Songs'], ['games', 'Games']],
  voice: [['', 'Today'], ['voice', 'Voice'], ['songs', 'Songs'], ['games', 'Games']],
};
const ICONS = {
  Today: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  Path: 'M6 20a2 2 0 100-4 2 2 0 000 4zM18 8a2 2 0 100-4 2 2 0 000 4zM8 18h6a3 3 0 000-6h-4a3 3 0 010-6h6',
  Strum: 'M7 4v13M12 4v16M17 4v13M9 17l3 3 3-3',
  Voice: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4',
  Songs: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
  Games: 'M13 3L5 14h6l-1 7 8-11h-6z',
  More: 'M5 7h14M5 12h14M5 17h14',
};
// pages that live under another tab
const PARENT = { session: '', lesson: 'path', song: 'songs', piece: 'book', level: 'book' };

const view = document.getElementById('view');
const tabBar = document.querySelector('.tabs');
let cleanup = null;
let renderSeq = 0;

function drawLevel() {
  const el = document.getElementById('lvl');
  const L = game.levelInfo();
  const goal = Math.min(1, game.xpToday() / game.DAILY_GOAL);
  clear(el).append(
    h('span.ring', { style: { '--p': goal } }, h('span', String(L.lvl))),
    h('span.lvl-txt', h('b', L.title), h('span', `${L.into} / ${L.need} XP`))
  );
  el.title = `Level ${L.lvl} · today ${game.xpToday()} of ${game.DAILY_GOAL} XP`;
}

function drawNav() {
  drawLevel();
  const inst = store.get().instrument;
  document.querySelectorAll('.inst button').forEach((b) => b.classList.toggle('on', b.dataset.inst === inst));
  const links = clear(document.querySelector('.links'));
  const cur = location.hash.replace(/^#\/?/, '').split('/')[0];
  for (const n of NAV[inst]) {
    if (n === '-') links.appendChild(h('div.sep'));
    else links.appendChild(h('a' + (n[0] === (PARENT[cur] || cur) ? '.on' : '') + (TABS[inst].some(([id]) => id === n[0]) ? '.in-tabs' : ''), { href: '#/' + n[0] }, n[1]));
  }
}

const icon = (name) => svg('svg', { viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));
function drawTabs() {
  const cur = location.hash.replace(/^#\/?/, '').split('/')[0];
  const at = PARENT[cur] ?? cur;
  const list = TABS[store.get().instrument];
  const inTabs = list.some(([id]) => id === at);
  clear(tabBar).append(
    ...list.map(([id, name]) => h('a' + (id === at ? '.on' : ''), { href: '#/' + id, 'aria-current': id === at ? 'page' : null }, icon(name), name)),
    h('button' + (inTabs ? '' : '.on'), { type: 'button', id: 'more', 'aria-controls': 'menu', 'aria-expanded': 'false', onclick: () => setMenu(!document.body.classList.contains('menu-open')) }, icon('More'), 'More')
  );
}
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  document.getElementById('more')?.setAttribute('aria-expanded', String(open));
}

async function route() {
  const seq = ++renderSeq;
  const [name, ...params] = location.hash.replace(/^#\/?/, '').split('/');
  const loader = ROUTES[name] || ROUTES[''];
  if (cleanup) {
    try {
      cleanup();
    } catch {}
    cleanup = null;
  }
  leave();
  audio.allOff();
  setMenu(false);
  drawNav();
  drawTabs();
  clear(view);
  try {
    const mod = await loader();
    if (seq !== renderSeq) return;
    const done = (await mod.render(view, params.map(decodeURIComponent))) || null;
    if (seq !== renderSeq) return void done?.();
    cleanup = done;
  } catch (e) {
    console.error(e);
    view.appendChild(h('div.card', h('h2', 'Something went wrong'), h('p.muted', String(e.message || e))));
  }
  view.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function deviceStatus() {
  const s = input.getStatus();
  const el = document.getElementById('st-midi');
  const text = { connected: `MIDI: ${s.device}`, none: 'MIDI: plug in a keyboard', unsupported: 'MIDI: use Chrome or Edge', denied: 'MIDI: permission denied', off: 'MIDI: checking…' }[s.midi];
  el.lastChild.textContent = text;
  el.className = s.midi === 'connected' ? 'ok' : s.midi === 'none' ? 'warn' : '';
  const m = document.getElementById('st-mic');
  m.lastChild.textContent = mic.isOn() ? 'Mic: listening' : 'Mic: off';
  m.className = mic.isOn() ? 'ok' : '';
}

async function boot() {
  const s = store.get();
  audio.setVolume(s.settings.volume);
  input.setEcho(s.settings.echo);
  input.initQwerty();
  input.on('status', deviceStatus);
  store.subscribe(() => drawLevel());
  input.initMidi().then(deviceStatus);
  setInterval(deviceStatus, 2000);
  document.querySelectorAll('.inst button').forEach((b) =>
    b.addEventListener('click', () => {
      store.update((st) => (st.instrument = b.dataset.inst));
      route();
    })
  );
  // Browsers need a gesture before sound: unlock audio on the first touch or key.
  const unlock = () => audio.audioCtx();
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
  try {
    await spotify.handleRedirect();
  } catch (e) {
    console.warn('Spotify login failed', e);
  }
  window.addEventListener('hashchange', route);
  document.querySelector('.shade').addEventListener('click', () => setMenu(false));
  document.querySelector('.links').addEventListener('click', () => setMenu(false));
  window.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));
  route();
}
boot();
