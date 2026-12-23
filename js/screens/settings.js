import { h, toast } from '../core/ui.js';
import * as store from '../core/store.js';
import * as audio from '../core/audio.js';
import * as input from '../core/input.js';
import * as spotify from '../core/spotify.js';
import { midiToName } from '../core/theory.js';

export function render(view) {
  const s = store.get();
  const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.settings.volume, oninput: (e) => { audio.setVolume(+e.target.value); store.update((st) => (st.settings.volume = +e.target.value)); } });
  const echo = h('input', { type: 'checkbox', checked: s.settings.echo, onchange: (e) => { input.setEcho(e.target.checked); store.update((st) => (st.settings.echo = e.target.checked)); } });
  const cid = h('input', { type: 'text', value: s.settings.spotifyClientId, placeholder: 'Paste your Spotify Client ID' });
  const file = h('input', { type: 'file', accept: 'application/json', class: 'hidden', onchange: async (e) => { try { store.importJson(await e.target.files[0].text()); toast('Progress restored', 'good'); location.reload(); } catch { toast('That file could not be read', 'bad'); } } });
  let resetArmed = 0;
  view.append(
    h('h1', 'Settings'),
    h('section.card',
      h('h3', 'Sound'),
      h('label.field', 'Volume', vol),
      h('label.small', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, echo, 'Play the app\'s piano sound for my MIDI keyboard (turn off if your keyboard has its own speakers)'),
      h('button.btn.sm', { type: 'button', onclick: () => audio.play([60, 64, 67], { dur: 1 }) }, 'Test sound')
    ),
    h('section.card',
      h('h3', 'Practice'),
      h('label.small', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, h('input', { type: 'checkbox', checked: s.settings.notes.fix, onchange: (e) => store.update((st) => (st.settings.notes.fix = e.target.checked)) }), 'Fix mistakes straight away: after a wrong note, go back a little and play it cleanly twice')
    ),
    h('section.card',
      h('h3', 'Voice'),
      h('p.muted', s.voice.low ? `Your range: ${midiToName(s.voice.low)} to ${midiToName(s.voice.high)}` : 'Not measured yet.'),
      h('a.btn.sm', { href: '#/voice' }, 'Measure my range')
    ),
    h('section.card',
      h('h3', 'Spotify'),
      h('ol.small', { style: { margin: 0, paddingLeft: '20px', color: 'var(--soft)', display: 'flex', flexDirection: 'column', gap: '6px' } },
        h('li', 'Go to developer.spotify.com/dashboard and create an app (any name, e.g. Riyaz).'),
        h('li', 'Under Redirect URIs add exactly: ', h('code', spotify.redirectUri())),
        h('li', 'Tick "Web API", save, and copy the Client ID here.'),
        h('li', 'Then Songs → Spotify → Connect.')
      ),
      h('div.row', cid, h('button.btn.primary', { type: 'button', onclick: () => { store.update((st) => (st.settings.spotifyClientId = cid.value.trim())); toast('Saved', 'good'); } }, 'Save')),
      h('p.small.muted', spotify.connected() ? 'Connected.' : 'Not connected. Playing tracks needs Spotify Premium and Spotify open on a device.')
    ),
    h('section.card',
      h('h3', 'Your progress'),
      h('p.muted', `${Object.keys(s.lessonsDone).length} lessons done · ${s.sessions.length} sessions · ${s.songs.length} songs of your own. Saved in this browser only.`),
      h('div.row',
        h('button.btn.sm', { type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' })), download: `riyaz-backup-${store.today()}.json` }); a.click(); } }, 'Download backup'),
        h('button.btn.sm', { type: 'button', onclick: () => file.click() }, 'Restore from backup'),
        file,
        h('button.btn.sm.ghost', { type: 'button', onclick: () => { if (Date.now() - resetArmed < 3000) { store.reset(); location.hash = '#/'; location.reload(); } else { resetArmed = Date.now(); toast('Press again to erase all progress'); } } }, 'Reset everything')
      )
    ),
    h('p.small.muted', 'Riyaz · open source at github.com/rj8228/Riyaz')
  );
}
