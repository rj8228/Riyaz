// Riyaz: app shell, router and device status.
import * as input from './core/input.js';
import * as audio from './core/audio.js';
import * as store from './core/store.js';
import * as mic from './core/mic.js';
import * as spotify from './core/spotify.js';
import { h, clear } from './core/ui.js';
import * as game from './core/game.js';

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
  settings: () => import('./screens/settings.js'),
  games: () => import('./screens/games.js'),
  jam: () => import('./screens/jam.js'),
};

const NAV = {
  piano: [
    ['', 'Today'],
    ['path', 'Path & lessons'],
    ['clock', 'Theory clock'],
    ['songs', 'Songs'],
    ['games', 'Games'],
    ['jam', 'Jam'],
    ['play', 'Free play'],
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

const view = document.getElementById('view');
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
    else links.appendChild(h('a' + (n[0] === cur ? '.on' : ''), { href: '#/' + n[0] }, n[1]));
  }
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
  audio.allOff();
  drawNav();
  clear(view);
  try {
    const mod = await loader();
    if (seq !== renderSeq) return;
    cleanup = (await mod.render(view, params.map(decodeURIComponent))) || null;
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
  route();
}
boot();
