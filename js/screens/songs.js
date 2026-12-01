// Song library: built-in pieces, Raj's own chord sheets, Spotify, and local audio files.
import { h, clear, toast } from '../core/ui.js';
import * as store from '../core/store.js';
import * as spotify from '../core/spotify.js';
import * as sheetLib from '../core/sheet.js';
import { analyse } from '../core/analysis.js';
import { unlockedSongs } from './plan.js';
import { parseChord, mod12 } from '../core/theory.js';
import { localFiles } from './song.js';

export function render(view) {
  let tab = 'all';
  const tabs = h('div.pills');
  const listEl = h('div.list');
  const side = h('aside.card', { style: { flex: '1 1 300px' } });
  const TABS = [['all', 'All'], ['mine', 'My songs'], ['spotify', 'Spotify'], ['files', 'My audio files']];
  function drawTabs() {
    clear(tabs);
    TABS.forEach(([id, n]) => tabs.appendChild(h('button.pill' + (tab === id ? '.on' : ''), { type: 'button', onclick: () => ((tab = id), drawTabs(), drawList()) }, n)));
  }
  function drawList() {
    clear(listEl);
    if (tab === 'spotify') return drawSpotify(listEl);
    if (tab === 'files') return drawFiles(listEl);
    const songs = unlockedSongs().filter((s) => tab === 'all' || s.mine).sort((a, b) => b.ready - a.ready);
    if (!songs.length) listEl.appendChild(h('p.muted', 'No songs of your own yet. Add one on the right.'));
    songs.forEach((s) => {
      const chords = s.sheet ? sheetLib.chordsIn(sheetLib.parseSheet(s.sheet)) : s.loop || [...new Set(s.chords || [])];
      listEl.appendChild(
        h('a.item', { href: `#/song/${s.id}` },
          h('b', s.title),
          h('span.small.muted', `${s.artist || ''}${s.lang ? ' · ' + s.lang : ''}`),
          h('span.small', s.melody ? 'Melody + chords' : chords.slice(0, 5).join(' · ')),
          h('span.small', { style: { color: s.ready ? 'var(--teal)' : 'var(--muted)' } }, s.ready ? 'Ready' : 'Locked')
        )
      );
    });
  }
  drawTabs();
  drawList();
  drawAdd(side);
  view.append(
    h('div', h('h1', 'Songs'), h('p.lead', 'Sorted by how close you are to playing them. "Ready" means you know every chord in it. Locked songs still open: give them a go.')),
    tabs,
    h('div.row', { style: { alignItems: 'flex-start' } }, h('section', { style: { flex: '3 1 480px', minWidth: 0 } }, listEl), side)
  );
}

function drawAdd(side) {
  const title = h('input', { type: 'text', placeholder: 'Song title, e.g. Raabta' });
  const artist = h('input', { type: 'text', placeholder: 'Artist, e.g. Arijit Singh' });
  const sheet = h('textarea', { placeholder: 'Paste a chord sheet. Either style works:\n\n[C]Words with [G]chords inside\n\nor chords on their own line\nabove the words they belong to' });
  const loop = h('input', { type: 'text', placeholder: 'Or just a chord loop: C G Am F' });
  const status = h('div.small.muted');
  const lyricsBtn = h('button.btn.sm', {
    type: 'button',
    onclick: async () => {
      if (!title.value.trim()) return toast('Add a title first');
      status.textContent = 'Looking up lyrics on LRCLIB…';
      const res = await sheetLib.fetchLyrics(title.value, artist.value);
      if (!res) return void (status.textContent = 'No lyrics found. Paste them yourself, with or without chords.');
      const lines = (res.synced ? res.synced.map((x) => x.text) : res.plain.split('\n')).filter((l) => l.trim());
      const lp = loop.value.trim().split(/\s+/).filter((c) => parseChord(c));
      sheet.value = lp.length ? sheetLib.toChordPro(sheetLib.loopOverLyrics(lines, lp)) : lines.join('\n');
      sheet._lrc = res.synced;
      status.textContent = `Found "${res.title}" by ${res.artist}${res.synced ? ' (with timings)' : ''}. ${lp.length ? 'The chord loop is placed at the start of each line: adjust it to match the song.' : 'Add chords in [brackets], or a chord loop above and fetch again.'}`;
    },
  }, 'Fetch lyrics');
  const save = h('button.btn.primary', {
    type: 'button',
    onclick: () => {
      if (!title.value.trim()) return toast('Add a title');
      const lp = loop.value.trim().split(/\s+/).filter((c) => parseChord(c));
      if (!sheet.value.trim() && !lp.length) return toast('Add a chord sheet or a chord loop');
      const parsed = sheet.value.trim() ? sheetLib.parseSheet(sheet.value) : null;
      const chords = parsed ? sheetLib.chordsIn(parsed) : lp;
      const id = 'my-' + Date.now().toString(36);
      store.update((s) =>
        s.songs.unshift({
          id,
          mine: true,
          title: title.value.trim(),
          artist: artist.value.trim(),
          lang: /[ऀ-ॿ]/.test(sheet.value) ? 'Hindi' : '',
          key: chords[0] ? chords[0].replace(/m.*$/, '') : 'C',
          bpm: 80,
          sheet: parsed ? sheetLib.toChordPro(parsed) : '',
          loop: lp.length ? lp : null,
          lrc: sheet._lrc || null,
          needs: [],
        })
      );
      location.hash = `#/song/${id}`;
    },
  }, 'Save song');
  side.append(h('div.eyebrow', 'Add a song'), title, artist, h('div.row', lyricsBtn, h('span.small.muted', 'Free synced lyrics from LRCLIB')), loop, sheet, status, save);
}

async function drawSpotify(el) {
  const cid = store.get().settings.spotifyClientId;
  if (!cid) {
    el.append(h('div.card', h('h3', 'Connect Spotify'), h('p.muted', 'One-time setup: create a free app at developer.spotify.com, add the redirect URI shown in Settings, and paste the Client ID there.'), h('a.btn.primary', { href: '#/settings' }, 'Open Settings')));
    return;
  }
  if (!spotify.connected()) {
    el.append(h('div.card', h('h3', 'Connect Spotify'), h('p.muted', 'See your playlists here and play a track on your phone or laptop while you play along.'), h('button.btn.primary', { type: 'button', onclick: () => spotify.login().catch((e) => toast(e.message, 'bad')) }, 'Connect Spotify')));
    return;
  }
  el.append(h('p.muted', 'Loading your playlists…'));
  try {
    const lists = await spotify.playlists();
    clear(el);
    const tracksBox = h('div.list');
    const sel = h('select', { style: { maxWidth: '360px' } }, h('option', { value: '__liked' }, 'Liked songs'), lists.map((p) => h('option', { value: p.id, selected: /learn/i.test(p.name) || null }, `${p.name}${p.count != null ? ` (${p.count})` : ''}`)));
    const load = async () => {
      clear(tracksBox).appendChild(h('p.muted', 'Loading…'));
      try {
        const tracks = sel.value === '__liked' ? await spotify.liked() : await spotify.playlistTracks(sel.value);
        clear(tracksBox);
        tracks.forEach((t) => tracksBox.appendChild(h('div.item', h('b', t.title), h('span.small.muted', t.artist), h('span.small', `${Math.floor(t.duration / 60)}:${String(t.duration % 60).padStart(2, '0')}`),
          h('div.row', { style: { gap: '6px' } },
            h('button.btn.sm', { type: 'button', onclick: () => spotify.playTrack(t.uri).then(() => toast('Playing on your Spotify device')).catch((e) => toast(/NO_ACTIVE_DEVICE|404/.test(e.message) ? 'Open Spotify on a device first, then try again' : e.message, 'bad')) }, 'Play'),
            h('button.btn.sm.primary', { type: 'button', onclick: () => learnFromSpotify(t) }, 'Learn')))));
      } catch (e) {
        clear(tracksBox).appendChild(h('p.muted', `Couldn't load tracks: ${e.message}`));
      }
    };
    sel.addEventListener('change', load);
    el.append(h('div.row', sel, h('button.btn.sm.ghost', { type: 'button', onclick: () => (spotify.disconnect(), location.reload()) }, 'Disconnect')), tracksBox);
    load();
  } catch (e) {
    clear(el).appendChild(h('div.card', h('p.muted', `Spotify error: ${e.message}`), h('button.btn', { type: 'button', onclick: () => (spotify.disconnect(), location.reload()) }, 'Reconnect')));
  }
}

async function learnFromSpotify(t) {
  toast('Fetching lyrics…');
  const res = await sheetLib.fetchLyrics(t.title.replace(/\s*[\(\-].*$/, ''), t.artist.split(',')[0]);
  const id = 'sp-' + t.id;
  const lines = res ? (res.synced ? res.synced.map((x) => x.text) : res.plain.split('\n')).filter((l) => l.trim()) : [];
  store.update((s) => {
    s.songs = s.songs.filter((x) => x.id !== id);
    s.songs.unshift({ id, mine: true, title: t.title, artist: t.artist, spotifyUri: t.uri, bpm: 80, key: 'C', sheet: lines.join('\n'), lrc: res?.synced || null, loop: null, needs: [] });
  });
  toast(res ? 'Lyrics added. Now add the chords: edit the song and type them in [brackets].' : 'No lyrics found. Edit the song to paste lyrics and chords.');
  location.hash = `#/song/${id}`;
}

function drawFiles(el) {
  const inp = h('input', { type: 'file', accept: 'audio/*', multiple: true, class: 'hidden' });
  const out = h('div.list');
  const pick = h('button.btn.primary', { type: 'button', onclick: () => inp.click() }, 'Choose audio files');
  const drawRows = () => {
    clear(out);
    if (!localFiles.size) out.appendChild(h('p.muted', 'Files stay on your device and are analysed in the browser. They are kept until you reload the page.'));
    localFiles.forEach((f, id) =>
      out.appendChild(h('a.item', { href: `#/song/${id}` }, h('b', f.name), h('span.small.muted', f.analysis ? `${f.analysis.key.name} · Camelot ${f.analysis.key.camelot}` : 'Analysing…'), h('span.small', f.analysis ? `${f.analysis.bpm} BPM` : ''), h('span.btn.sm', 'Practise')))
    );
  };
  inp.addEventListener('change', async () => {
    for (const file of inp.files) {
      const id = 'file-' + Math.random().toString(36).slice(2, 8);
      localFiles.set(id, { name: file.name.replace(/\.[^.]+$/, ''), file, url: URL.createObjectURL(file), analysis: null });
      drawRows();
      try {
        localFiles.get(id).analysis = await analyse(file);
      } catch (e) {
        toast(`Couldn't read ${file.name}`, 'bad');
      }
      drawRows();
    }
  });
  el.append(h('div.row', pick, h('span.small.muted', 'mp3, m4a, wav: anything your browser can play')), inp, out);
  drawRows();
}
export { mod12 };
