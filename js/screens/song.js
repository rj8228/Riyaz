// One song: Play & Sing (6-stage ladder), Instrumental (arrangement levels) or
// audio-file practice (loop, slow down). Also used by the ukulele screen's sheet view.
import { h, add, clear, keyboard, toast, pitchTrace } from '../core/ui.js';
import * as store from '../core/store.js';
import * as audio from '../core/audio.js';
import * as input from '../core/input.js';
import * as mic from '../core/mic.js';
import * as spotify from '../core/spotify.js';
import * as sheetLib from '../core/sheet.js';
import { BUILT_IN, parseMelody } from '../data/songs.js';
import { parseChord, voiceChord, bassNote, mod12, PRETTY, transposeChord, pc, scalePcs } from '../core/theory.js';
import { Band } from '../core/band.js';
import { noteView, reveal } from '../core/notes.js';
import * as log from '../core/log.js';
import { coach } from '../core/coach.js';
import { fixer } from '../core/fix.js';
import * as game from '../core/game.js';
import { confetti, sfx, pop } from '../core/fx.js';

export const localFiles = new Map(); // id → { name, file, url, analysis }

export const STAGES = [
  { name: 'Chords', tip: 'Just the chords, no rhythm. Play each one, look at the next, move. Wait mode: the song waits for you.' },
  { name: 'On the beat', tip: 'One chord per bar, right on beat 1, with the click. Let each chord ring the whole bar.' },
  { name: 'Hum along', tip: 'Same as stage 2, and hum the tune. Your hands should not change at all.' },
  { name: 'Sing · beat 1', tip: 'Sing the words while your hands play on beat 1 only. Watch the gold anchor words: they land on the chord change.' },
  { name: 'Rhythm', tip: 'Add a left-hand bass note on beat 1 and the chord on beats 2, 3 and 4 (or keep stage 4 if this is too much).' },
  { name: 'Perform', tip: 'Play and sing it through. Turn on Record me to listen back.' },
];

export function findSong(id) {
  if (localFiles.has(id)) {
    const f = localFiles.get(id);
    return { id, title: f.name, file: f, bpm: f.analysis?.bpm || 90, key: f.analysis ? PRETTY[f.analysis.key.root] : 'C', fileOnly: true };
  }
  return store.get().songs.find((s) => s.id === id) || BUILT_IN.find((s) => s.id === id);
}

/** Bars of the song as chord names (from the sheet, the chord list, or the loop). */
export function songBars(song, transpose = 0) {
  let chords;
  if (song.sheet && /\[/.test(song.sheet)) chords = sheetLib.parseSheet(song.sheet).flatMap((l) => l.segs.map((s) => s.chord).filter(Boolean));
  else if (song.chords) chords = song.chords;
  else if (song.loop) chords = Array.from({ length: 16 }, (_, i) => song.loop[i % song.loop.length]);
  else chords = ['C'];
  return chords.map((c) => (transpose ? transposeChord(c, transpose) : c));
}

/** Render a chord sheet; returns { el, highlight(barIndex) } where bar = nth chord. */
export function renderSheet(song, transpose = 0, { strums = null } = {}) {
  const el = h('div.lyrics');
  const chordEls = [];
  const lineOf = [];
  let lines = [];
  if (song.sheet) lines = sheetLib.parseSheet(song.sheet);
  if (song.sheet && !/\[|^\s*[A-G]/m.test(song.sheet) && song.loop) lines = sheetLib.loopOverLyrics(song.sheet.split('\n').filter((l) => l.trim()), song.loop);
  if (!lines.length) {
    const bars = songBars(song);
    for (let i = 0; i < bars.length; i += 4) lines.push({ segs: bars.slice(i, i + 4).map((c) => ({ chord: c, text: '        ' })) });
  }
  if (transpose) lines = sheetLib.transposeSheet(lines, transpose);
  lines.forEach((l, li) => {
    const row = h('div.lyr-line');
    l.segs.forEach((s) => {
      const ch = h('span.ch', s.chord || '');
      const txt = s.text || ' ';
      const m = /^(\s*\S+)([\s\S]*)$/.exec(txt);
      const seg = h('span.seg', ch, h('span.tx', s.chord && m ? [h('span.anc', m[1]), m[2]] : txt));
      if (s.chord) {
        chordEls.push(ch);
        lineOf.push(row);
      }
      row.appendChild(seg);
    });
    el.appendChild(row);
  });
  if (!chordEls.length) el.prepend(h('div.banner', 'This song has words but no chords yet. Edit it and add chords in [brackets], e.g. [C]Morning [G]light.'));
  return {
    el,
    count: chordEls.length,
    highlight(i) {
      chordEls.forEach((c, k) => c.classList.toggle('now', k === i));
      const row = lineOf[i];
      el.querySelectorAll('.lyr-line').forEach((r) => r.classList.remove('now', 'past'));
      if (row) {
        row.classList.add('now');
        let p = row.previousElementSibling;
        while (p) p.classList.add('past'), (p = p.previousElementSibling);
        // scroll the lyrics box only, so the page (and the piano) stays put
        const box = el.parentElement;
        const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
        box.scrollTo({ top: top - (box.clientHeight - row.offsetHeight) / 2, behavior: 'smooth' });
      }
    },
  };
}

/** Suggest a transpose (semitones) that fits the song's key into Raj's vocal range. */
function suggestTranspose(song) {
  const v = store.get().voice;
  if (!v.low || !v.high) return null;
  const keyPc = pc(song.key || 'C') ?? 0;
  const mid = (v.low + v.high) / 2;
  // assume the tune centres around the key's 5th above middle C
  let best = 0,
    bestD = 99;
  for (let t = -6; t <= 6; t++) {
    const centre = 60 + mod12(keyPc + t) + 4;
    const d = Math.abs(centre - mid) + Math.abs(centre - 12 - mid) * 0; // rough
    if (d < bestD) (bestD = d), (best = t);
  }
  return best;
}

export async function render(view, [id]) {
  const song = findSong(id);
  if (!song) {
    view.appendChild(h('div.card', h('h2', 'Song not found'), h('a.btn', { href: '#/songs' }, 'Back to songs')));
    return;
  }
  const inst = store.get().instrument;
  if (inst === 'uke' && !song.fileOnly) {
    const uke = await import('./uke.js');
    return uke.renderSong(view, song);
  }
  const modes = [];
  if (!song.fileOnly) modes.push(['sing', 'Play & Sing']);
  if (song.melody) modes.push(['instr', 'Instrumental']);
  if (song.fileOnly || song.spotifyUri) modes.push(['track', song.fileOnly ? 'Practise with the track' : 'Spotify track']);
  let mode = song.melody && !song.sheet ? 'instr' : modes[0][0];
  const body = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '18px' } });
  const modeBar = h('div.pills');
  let cleanup = null;
  const draw = () => {
    if (cleanup) cleanup();
    clear(body);
    clear(modeBar);
    modes.forEach(([m, n]) => modeBar.appendChild(h('button.pill' + (m === mode ? '.on' : ''), { type: 'button', onclick: () => ((mode = m), draw()) }, n)));
    cleanup = mode === 'sing' ? singMode(body, song) : mode === 'instr' ? instrMode(body, song) : trackMode(body, song);
  };
  add(view,
    h('div.row.between', h('div', h('div.muted.small', [song.artist, song.lang].filter(Boolean).join(' · ')), h('h1', song.title)),
      h('div.row', song.template ? h('button.btn.sm.primary', { type: 'button', onclick: () => addLyrics(song) }, 'Add lyrics (LRCLIB)') : null, song.mine ? h('button.btn.sm', { type: 'button', onclick: () => editSong(view, song) }, 'Edit') : null, h('a.btn.sm.ghost', { href: '#/songs' }, 'All songs'))),
    modes.length > 1 ? modeBar : null,
    body
  );
  draw();
  return () => cleanup && cleanup();
}

/** Template songs carry only a chord loop: fetch lyrics and save an editable copy. */
async function addLyrics(song) {
  toast('Looking up lyrics on LRCLIB…');
  const res = await sheetLib.fetchLyrics(song.title, song.artist);
  if (!res) return toast('No lyrics found on LRCLIB. Use Songs → Add a song to paste them.', 'bad');
  const lines = (res.synced ? res.synced.map((x) => x.text) : res.plain.split('\n')).filter((l) => l.trim());
  const id = 'my-' + song.id;
  store.update((s) => {
    s.songs = s.songs.filter((x) => x.id !== id);
    s.songs.unshift({ ...song, id, mine: true, template: false, sheet: sheetLib.toChordPro(sheetLib.loopOverLyrics(lines, song.loop)), lrc: res.synced || null });
  });
  toast('Lyrics added with the chord loop at each line. Use Edit to move chords to the right words.', 'good');
  location.hash = `#/song/${id}`;
}

function editSong(view, song) {
  clear(view);
  const title = h('input', { type: 'text', value: song.title });
  const artist = h('input', { type: 'text', value: song.artist || '' });
  const bpm = h('input', { type: 'number', value: song.bpm || 80, min: 40, max: 200 });
  const key = h('input', { type: 'text', value: song.key || 'C' });
  const loop = h('input', { type: 'text', value: (song.loop || []).join(' '), placeholder: 'Chord loop, e.g. C G Am F' });
  const sheet = h('textarea', { style: { minHeight: '320px' } });
  sheet.value = song.sheet || '';
  view.append(
    h('h1', `Edit: ${song.title}`),
    h('p.muted', 'Put chords in [brackets] right before the syllable where they change: [C]Morning [G]light. Or put a chord loop below and the app places it at each line start.'),
    h('div.grid', h('label.field', 'Title', title), h('label.field', 'Artist', artist), h('label.field', 'Tempo (BPM)', bpm), h('label.field', 'Key', key)),
    h('label.field', 'Chord loop (optional)', loop),
    h('label.field', 'Lyrics and chords', sheet),
    h('div.row',
      h('button.btn.primary', {
        type: 'button',
        onclick: () => {
          store.update((s) => {
            const x = s.songs.find((y) => y.id === song.id);
            Object.assign(x, { title: title.value, artist: artist.value, bpm: +bpm.value || 80, key: key.value || 'C', sheet: sheet.value, loop: loop.value.trim() ? loop.value.trim().split(/\s+/).filter((c) => parseChord(c)) : null });
          });
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        },
      }, 'Save'),
      h('button.btn.ghost', { type: 'button', onclick: () => { if (confirmDelete()) { store.update((s) => (s.songs = s.songs.filter((y) => y.id !== song.id))); location.hash = '#/songs'; } } }, 'Delete song'),
      h('button.btn.ghost', { type: 'button', onclick: () => window.dispatchEvent(new HashChangeEvent('hashchange')) }, 'Cancel')
    )
  );
}
const confirmDelete = () => {
  // inline confirm without a browser dialog: second click within 3 s
  const now = Date.now();
  if (confirmDelete.t && now - confirmDelete.t < 3000) return true;
  confirmDelete.t = now;
  toast('Press Delete again to confirm');
  return false;
};

/* ---------------------------------------------------------------- Play & Sing */
function singMode(body, song) {
  const prog = store.get().songProgress[song.id] || { stage: 0 };
  let stage = prog.stage || 0;
  let transpose = 0;
  let bpm = Math.min(song.bpm || 80, 90);
  let backing = true;
  let bandOn = (song.timeSig || 4) === 4;
  let flow = true;
  let band = null;
  let clockB = null,
    offs = [],
    sheetView = null,
    micOff = null;
  const sugg = suggestTranspose(song);

  const stageBar = h('div.pills');
  const tip = h('p.muted');
  const sheetBox = h('section.card.sheet');
  const fb = h('div.feedback');
  const handsMeter = h('div.small.muted', 'Hands: start to see timing');
  const voiceBox = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
  const keyLbl = h('span.chip.gold');
  const bpmLbl = h('span.small.muted');
  const startBtn = h('button.btn.primary', { type: 'button', onclick: () => (clockB?.running || waitActive ? (stop(), ready()) : start()) }, 'Start');
  const kb = keyboard({ from: 48, to: 79 });
  kb.el.classList.add('dock');
  const bars = () => songBars(song, transpose);
  const per = song.timeSig || 4;
  const eventsOf = (list) => list.map((c) => ({ notes: voiceChord(c), beats: per, label: c }));
  const notes = noteView(kb, eventsOf(bars()), { per });
  const listen = coach();
  let waiting = null; // playing the first chord starts the song, so your hands stay on the keys
  function ready(msg = '') {
    const first = bars()[0];
    if (!first) return;
    fb.textContent = `${msg} Play ${first} to start.`.trim();
    fb.className = 'feedback hint';
    kb.target(voiceChord(first));
    kb.target([], { cls: 'next' });
    notes.unmark();
    notes.at(0);
    waiting?.();
    waiting = input.whenPlayed(voiceChord(first), start);
  }

  function drawStages() {
    clear(stageBar);
    STAGES.forEach((s, i) => stageBar.appendChild(h('button.pill' + (i === stage ? '.on' : i < (prog.stage || 0) ? '.done' : ''), { type: 'button', onclick: () => ((stage = i), stop(), drawStages(), begin()) }, `${i + 1} · ${s.name}`)));
    tip.textContent = STAGES[stage].tip;
  }
  function drawSheet() {
    clear(sheetBox);
    sheetView = renderSheet(song, transpose);
    sheetBox.appendChild(sheetView.el);
    keyLbl.textContent = `Key ${transpose ? transposeChord(song.key || 'C', transpose) : song.key || 'C'}${transpose ? ` (${transpose > 0 ? '+' : ''}${transpose})` : ''}`;
    bpmLbl.textContent = `${bpm} BPM`;
    notes.set(eventsOf(bars()));
  }
  /** Chords wait for you, so stage 1 starts by itself; the others start on the first chord. */
  const begin = () => (stage === 0 ? start() : ready());
  let waitActive = false;
  let runId = 0; // goes up on every start and stop, so an old wait loop knows to end
  async function start() {
    stop();
    const my = runId;
    audio.audioCtx();
    const list = bars();
    startBtn.textContent = 'Stop';
    notes.unmark();
    listen.reset();
    listen.say('');
    reveal(fb, kb);
    const struck = []; // the notes of the chord being played, for the coach
    offs.push(input.on('on', (m, v, t, source) => (struck.push({ m, v, t: performance.now(), midi: source === 'midi' }), struck.length > 40 && struck.shift())));
    if (stage === 0) {
      // wait mode: each chord in order
      waitActive = true;
      const fix = fixer(list.length);
      let slipped = false,
        note = '';
      for (let i = 0; i < list.length; i++) {
        sheetView.highlight(i);
        notes.at(i);
        kb.target(voiceChord(list[i]));
        kb.target(list[i + 1] ? voiceChord(list[i + 1]) : [], { cls: 'next' });
        fb.textContent = `${note} Play ${list[i]}.`.trim();
        fb.className = 'feedback hint';
        const r = await input.waitFor(voiceChord(list[i]));
        if (my !== runId) return;
        notes.mark(i, r.ok);
        if (r.ok) {
          if (!slipped) log.hit();
          listen.hit(1, struck.splice(0));
          const to = fix.next(i, slipped);
          slipped = false;
          note = to.say || (fix.on ? note : '');
          if (to.loop) notes.unmark();
          i = to.i - 1;
        } else {
          if (!slipped) log.slip(voiceChord(list[i])[0]);
          slipped = true;
          struck.length = 0;
          r.played.filter((m) => !parseChord(list[i]).pcs.includes(mod12(m))).forEach((m) => (kb.flash(m, 'miss'), notes.wrong(m)));
          fb.textContent = `Not quite: ${list[i]} is ${parseChord(list[i]).pcs.map((p) => PRETTY[p]).join(' ')}`;
          fb.className = 'feedback bad';
          i--;
        }
        await new Promise((res) => {
          if (!input.held().length) return res();
          const off = input.on('off', () => input.held().length === 0 && (off(), res()));
        });
        if (my !== runId) return;
      }
      finish(1);
      return;
    }
    let hits = 0,
      judged = 0;
    let win = [];
    const hitBeats = new Set();
    clockB = new audio.BeatClock({
      bpm,
      beatsPerBar: per,
      clickOn: true,
      onBeat: (b, at) => {
        if (b < 0) {
          fb.textContent = `Count-in ${-b}`;
          fb.className = 'feedback hint';
          return;
        }
        const barN = Math.floor(b / per);
        if (barN >= list.length) {
          for (let k = hits; k < judged; k++) log.slip(voiceChord(list[0])[0]); // chords that never came
          return finish(judged ? hits / judged : 1);
        }
        const c = list[barN];
        if (b % per === 0) {
          fb.textContent = `${c}${list[barN + 1] ? `, then ${list[barN + 1]}` : ''}`;
          fb.className = 'feedback';
          if (barN > 0 && !hitBeats.has(b - per)) notes.mark(barN - 1, false);
          sheetView.highlight(barN);
          kb.target(voiceChord(c));
          judged++;
          if (!bandOn && backing && stage >= 3) audio.play(voiceChord(c).map((m) => m - 12), { when: at, dur: per * clockB.spb * 0.9, velocity: 40 });
        }
        if (b % per === per - 1 && list[barN + 1]) kb.target(voiceChord(list[barN + 1]), { cls: 'next' });
      },
    });
    offs.push(
      input.on('on', (m, v, t) => {
        if (!clockB?.running) return;
        win = win.filter((x) => t - x.t < 0.3);
        win.push({ m, t });
        const { beat, off } = clockB.offset(t);
        if (beat < 0 || beat % per !== 0) return;
        const c = list[beat / per];
        if (!c) return;
        const want = parseChord(c).pcs;
        if (want.every((p) => win.some((x) => mod12(x.m) === p)) && !hitBeats.has(beat)) {
          hitBeats.add(beat);
          hits++;
          notes.mark(beat / per, true);
          listen.hit(per, struck.filter((x) => performance.now() - x.t < 350 && want.includes(mod12(x.m))));
          const ms = Math.round(off * 1000);
          log.hit(ms);
          handsMeter.textContent = `Hands: ${hits} of ${judged} on time · last ${Math.abs(ms) < 90 ? 'on the beat' : ms < 0 ? -ms + ' ms early' : ms + ' ms late'}`;
          handsMeter.style.color = Math.abs(ms) < 150 ? 'var(--teal)' : 'var(--saffron)';
        }
      })
    );
    clockB.clickOn = !bandOn;
    clockB.start(per);
    notes.follow(() => clockB?.pos ?? 0);
    if (bandOn) {
      band = new Band({ bpm, chords: list, groove: bpm < 80 ? 'ballad' : 'pop', pad: stage >= 3, bass: true, drums: true });
      band.start(1);
    }
  }
  function finish(acc) {
    stop();
    const pct = Math.round(acc * 100);
    let flowMsg = '';
    if (flow && stage > 0) {
      if (pct >= 90) (bpm = Math.min(160, bpm + 4)), (flowMsg = ` Flow: tempo up to ${bpm} BPM.`);
      else if (pct < 60) (bpm = Math.max(40, bpm - 4)), (flowMsg = ` Flow: easing to ${bpm} BPM.`);
      bpmLbl.textContent = `${bpm} BPM`;
    }
    listen.say(listen.advice(acc));
    const done = `${stage === 0 ? 'You played it all the way through.' : `${pct}% of chord changes on time.`}${flowMsg}`;
    game.award(8 + Math.round(acc * 12), 'song run');
    if (pct >= 80 && stage >= (prog.stage || 0) && stage < 5) {
      store.update((s) => (s.songProgress[song.id] = { ...(s.songProgress[song.id] || {}), stage: Math.min(5, stage + 1) }));
      prog.stage = stage + 1;
      confetti(90);
      sfx('great');
      game.award(40, `stage ${stage + 2} unlocked`);
    }
    const up = pct >= 80 && stage < 5;
    if (up) stage++;
    drawStages();
    ready(up ? `${done} Next: ${STAGES[stage].name}.` : `${done} Once more:`);
  }
  function stop() {
    runId++;
    waitActive = false;
    waiting?.();
    waiting = null;
    clockB?.stop();
    clockB = null;
    band?.stop();
    band = null;
    offs.forEach((f) => f());
    offs = [];
    startBtn.textContent = 'Start';
  }
  // voice panel: mic + chord-tone check
  const micBtn = h('button.btn.sm', { type: 'button', onclick: toggleMic }, 'Turn on mic');
  const trace = pitchTrace({ low: 43, high: 72, width: 520, height: 150 });
  const voiceStat = h('div.small.muted', 'Sing and see your pitch. Gold dots on chord notes are a safe landing.');
  let inTune = 0,
    frames = 0;
  async function toggleMic() {
    if (micOff) {
      micOff();
      micOff = null;
      mic.stop();
      micBtn.textContent = 'Turn on mic';
      return;
    }
    if (!(await mic.start())) return toast('Microphone permission was denied', 'bad');
    micBtn.textContent = 'Mic on';
    micOff = mic.listen((f) => {
      trace.push(f.exact);
      if (f.midi != null) {
        frames++;
        const c = parseChord(bars()[Math.max(0, currentBar())] || 'C');
        const keyPcs = scalePcs(pc(transposeChord(song.key || 'C', transpose)) ?? 0);
        if (c.pcs.includes(mod12(f.midi)) || keyPcs.includes(mod12(f.midi))) inTune++;
        if (frames % 15 === 0) voiceStat.textContent = `Voice: ${PRETTY[mod12(f.midi)]}${f.cents > 0 ? '+' : ''}${f.cents}¢ · ${Math.round((inTune / frames) * 100)}% in key`;
      }
    });
  }
  const currentBar = () => {
    const nowEl = sheetView?.el.querySelector('.ch.now');
    return nowEl ? [...sheetView.el.querySelectorAll('.ch')].filter((x) => x.textContent).indexOf(nowEl) : 0;
  };
  voiceBox.append(h('div.row.between', h('h3', 'Voice'), micBtn), trace.el, voiceStat);

  drawStages();
  drawSheet();
  add(body,
    stageBar,
    tip,
    h('div.row',
      startBtn,
      h('button.btn.sm', { type: 'button', onclick: () => ((transpose -= 1), stop(), drawSheet(), begin()) }, 'Key −'),
      keyLbl,
      h('button.btn.sm', { type: 'button', onclick: () => ((transpose += 1), stop(), drawSheet(), begin()) }, 'Key +'),
      sugg != null && sugg !== 0 ? h('button.btn.sm', { type: 'button', onclick: () => ((transpose = sugg), stop(), drawSheet(), begin()) }, `Fit my voice (${sugg > 0 ? '+' : ''}${sugg})`) : null,
      h('button.btn.sm', { type: 'button', onclick: () => ((bpm = Math.max(40, bpm - 5)), stop(), drawSheet(), begin()) }, 'Slower'),
      bpmLbl,
      h('button.btn.sm', { type: 'button', onclick: () => ((bpm = Math.min(160, bpm + 5)), stop(), drawSheet(), begin()) }, 'Faster'),
      h('label.check', h('input', { type: 'checkbox', checked: bandOn, disabled: (song.timeSig || 4) !== 4, onchange: (e) => (bandOn = e.target.checked) }), 'Band (drums + bass; chords from stage 4)'),
      h('label.check', h('input', { type: 'checkbox', checked: true, onchange: (e) => (flow = e.target.checked) }), 'Flow tempo (speeds up as you nail it)'),
      song.spotifyUri ? h('button.btn.sm', { type: 'button', onclick: () => spotify.playTrack(song.spotifyUri).then(() => toast('Playing on Spotify')).catch((e) => toast(e.message, 'bad')) }, 'Play original on Spotify') : null
    ),
    h('div.song-grid',
      h('div.song-notes', h('div.row.between', fb, notes.tools), notes.el, listen.el),
      h('div.song-side', sheetBox, h('aside.card', h('h3', 'Hands'), handsMeter, voiceBox)),
      kb.el
    )
  );
  begin();
  reveal(fb, kb);
  if (!store.get().voice.low) body.insertBefore(h('div.banner', 'Tip: find your vocal range in Voice training once, and every song can move to a key that fits you.'), stageBar);
  return () => {
    stop();
    notes.destroy();
    kb.destroy();
    micOff && micOff();
    mic.stop();
  };
}

/* ---------------------------------------------------------------- Instrumental */
export const LEVELS = [
  { name: 'Melody', desc: 'Right-hand melody only. The song waits for each note.' },
  { name: '+ Bass', desc: 'Melody, plus the left-hand root note when the chord changes.' },
  { name: '+ Chords', desc: 'Melody, plus a left-hand block chord on each change.' },
  { name: 'Listen', desc: 'Hear the full arrangement: melody with broken chords.' },
];
function instrMode(body, song) {
  let level = 0;
  const melody = parseMelody(song.melody);
  const per = song.timeSig || 4;
  const beatsPerChord = song.chordBeats || per;
  const chordAt = (beat) => song.chords[Math.floor(beat / beatsPerChord)] || song.chords.at(-1);
  // events: each melody note with the LH notes required at that moment
  const events = [];
  let beat = 0,
    lastChord = null;
  for (const n of melody) {
    if (n.midi != null) {
      const c = chordAt(beat);
      const change = c !== lastChord;
      lastChord = c;
      events.push({ midi: n.midi, beat, beats: n.beats, chord: c, change });
    }
    beat += n.beats;
  }
  const lvlBar = h('div.pills');
  const desc = h('p.muted');
  const fb = h('div.feedback');
  const kb = keyboard({ from: 36, to: 84 });
  kb.el.classList.add('dock');
  const leftHand = (e) => (level >= 1 && e.change ? (level === 1 ? [bassNote(e.chord)] : voiceChord(e.chord, 48)) : []);
  const sheetEvents = () => events.map((e) => ({ notes: [e.midi], lh: leftHand(e), beat: e.beat, beats: e.beats, lhBeats: beatsPerChord, label: '' }));
  const notes = noteView(kb, sheetEvents(), { per });
  const listen = coach();
  const chordLbl = h('div.big-note', '–');
  const progress = h('div.meter', h('i', { style: { width: '0%' } }));
  const startBtn = h('button.btn.primary', { type: 'button', onclick: () => run() }, 'Start');
  const loopBox = h('div.row');
  let missAt = [];
  const drawLevels = () => {
    clear(lvlBar);
    LEVELS.forEach((l, i) => lvlBar.appendChild(h('button.pill' + (i === level ? '.on' : ''), { type: 'button', onclick: () => ((level = i), drawLevels(), level < 3 ? run() : (halt(), notes.set(sheetEvents()))) }, `Level ${i + 1} · ${l.name}`)));
    desc.textContent = LEVELS[level].desc;
  };
  let runId = 0; // goes up on every start and stop, so an old run knows to end
  let stopWaiting = null;
  function halt() {
    runId++;
    stopWaiting?.();
    audio.allOff();
    startBtn.textContent = 'Start';
  }
  async function run(from = 0, to = events.length, reps = 1) {
    halt();
    const my = runId;
    const here = () => my === runId;
    audio.audioCtx();
    clear(loopBox);
    notes.set(sheetEvents());
    listen.reset();
    listen.say('');
    if (level === 3) {
      // listen: melody + broken chords
      const spb = 60 / (song.bpm || 90);
      const t0 = audio.now() + 0.1;
      events.forEach((e) => audio.play(e.midi, { when: t0 + e.beat * spb, dur: spb * 0.9 }));
      const totalBeats = melody.reduce((a, n) => a + n.beats, 0);
      for (let b = 0; b < totalBeats; b += beatsPerChord) {
        const notes = voiceChord(chordAt(b), 48);
        for (let k = 0; k < beatsPerChord * 2; k++) audio.play(notes[[0, 2, 1, 2][k % 4]], { when: t0 + (b + k / 2) * spb, dur: spb * 0.5, velocity: 50 });
      }
      notes.follow(() => (here() ? (audio.now() - t0) / spb : null));
      fb.textContent = 'Listen to the full arrangement.';
      return;
    }
    startBtn.textContent = 'Restart';
    let wrong = 0;
    if (from === 0 && to === events.length) missAt = new Array(events.length).fill(0);
    const fix = fixer(events.length);
    let slipped = false;
    for (let rep = 0; rep < reps && here(); rep++)
    for (let i = from; i < to && here(); i++) {
      const e = events[i];
      const lh = leftHand(e);
      notes.at(i);
      const struck = [];
      kb.target([e.midi, ...lh]);
      if (events[i + 1]) kb.target([events[i + 1].midi], { cls: 'next' });
      chordLbl.textContent = e.chord;
      progress.firstChild.style.width = (i / events.length) * 100 + '%';
      const needRH = e.midi;
      const needLH = new Set(lh.map(mod12));
      await new Promise((res) => {
        const gotLH = new Set();
        let gotRH = false;
        const off = input.on('on', (m, v, t, source) => {
          struck.push({ m, v, t: performance.now(), midi: source === 'midi' });
          // the left hand can need the same note name as the melody, so check it before other octaves
          if (m === needRH) gotRH = true;
          else if (m < 60 && needLH.has(mod12(m)) && !gotLH.has(mod12(m))) gotLH.add(mod12(m));
          else if (mod12(m) === mod12(needRH) && m >= 55) gotRH = true;
          else {
            if (!fix.on) wrong++;
            if (!slipped) log.slip(needRH, m);
            slipped = true;
            missAt[i] = (missAt[i] || 0) + 1;
            game.recordNote(mod12(needRH), false);
            kb.flash(m, 'miss');
            struck.pop();
            notes.wrong(m);
            notes.mark(i, false);
            fb.textContent = `Next: ${PRETTY[mod12(needRH)]}${lh.length ? ` with ${e.chord} in the left hand` : ''}`;
            fb.className = 'feedback bad';
          }
          if (gotRH && gotLH.size >= needLH.size) {
            fb.textContent = '';
            if (!slipped) log.hit();
            if (struck.length) listen.hit(e.beats, struck);
            notes.mark(i, true);
            stopWaiting();
          }
        });
        stopWaiting = () => (off(), (stopWaiting = null), res());
      });
      if (!here()) break;
      const step = fix.next(i, slipped);
      slipped = false;
      if (step.loop) notes.unmark();
      if (step.say) (fb.textContent = step.say), (fb.className = 'feedback hint');
      i = step.i - 1;
    }
    if (here()) {
      progress.firstChild.style.width = '100%';
      notes.at(events.length);
      const n = (to - from) * reps;
      const acc = Math.round((n / (n + wrong)) * 100);
      const isLoop = !(from === 0 && to === events.length);
      fb.textContent = isLoop ? `Smart loop done: ${acc}% clean.${acc >= 90 ? ' Now try the whole piece again.' : ''}` : `Finished level ${level + 1}: ${acc}% accuracy.`;
      listen.say(listen.advice(acc / 100));
      fb.className = 'feedback good';
      game.award(isLoop ? 8 : 10 + level * 8 + Math.round(acc / 10), isLoop ? 'smart loop' : `level ${level + 1}`);
      if (acc >= 95) (confetti(70), sfx('great'));
      // smart loop: find the 6-note window with the most misses
      if (!isLoop && missAt.some((x) => x > 0)) {
        let bestI = 0, bestM = -1;
        for (let i = 0; i < events.length; i++) {
          const m = missAt.slice(i, i + 6).reduce((a, b) => a + b, 0);
          if (m > bestM) (bestM = m), (bestI = i);
        }
        const a = Math.max(0, bestI - 1), b = Math.min(events.length, bestI + 6);
        loopBox.append(h('button.btn', { type: 'button', onclick: () => run(a, b, 3) }, `Smart loop: notes ${a + 1}–${b} ×3`), h('span.small.muted', `${bestM} slip${bestM === 1 ? '' : 's'} happened there`));
      }
      store.update((s) => (s.songProgress[song.id] = { ...(s.songProgress[song.id] || {}), level: Math.max(level, s.songProgress[song.id]?.level || 0) }));
      // carry on without a click: the next level if that was clean, or the same one again
      const up = !isLoop && acc >= 85 && level < 2;
      if (up) level++, drawLevels();
      kb.target([events[0].midi]);
      kb.target([], { cls: 'next' });
      fb.textContent += up ? ` Next: ${LEVELS[level].name}. Play ${PRETTY[mod12(events[0].midi)]} to start.` : ` Play ${PRETTY[mod12(events[0].midi)]} to go again.`;
      const off = input.whenPlayed([events[0].midi], () => run(), { after: 1500 });
      stopWaiting = () => (off(), (stopWaiting = null));
    }
  }
  drawLevels();
  body.append(
    lvlBar,
    desc,
    h('div.row', startBtn, h('button.btn', { type: 'button', onclick: () => (audio.allOff(), audio.playSequence(melody, song.bpm || 90)) }, 'Hear the melody'), h('div.chord-now', h('span.small.muted', 'Chord now'), chordLbl)),
    progress,
    h('div.row.between', fb, notes.tools),
    notes.el,
    listen.el,
    loopBox,
    kb.el
  );
  run();
  reveal(fb, kb);
  return () => {
    halt();
    notes.destroy();
    kb.destroy();
  };
}

/* ---------------------------------------------------------------- Track practice */
function trackMode(body, song) {
  if (!song.fileOnly) {
    body.append(h('section.card', h('h3', 'Play the original on Spotify'), h('p.muted', 'Starts the track on your active Spotify device (open Spotify on your phone or laptop first). Spotify does not let apps slow down or loop its audio: for that, use your own audio file.'),
      h('div.row', h('button.btn.primary', { type: 'button', onclick: () => spotify.playTrack(song.spotifyUri).then(() => toast('Playing')).catch((e) => toast(e.message, 'bad')) }, 'Play'), h('button.btn', { type: 'button', onclick: () => spotify.pause().catch(() => {}) }, 'Pause'))));
    return () => {};
  }
  const f = song.file;
  const el = h('audio', { src: f.url, controls: true, style: { width: '100%' } });
  el.preservesPitch = true;
  let loopA = null,
    loopB = null;
  const loopLbl = h('span.small.muted', 'No loop');
  el.addEventListener('timeupdate', () => {
    if (loopA != null && loopB != null && el.currentTime >= loopB) el.currentTime = loopA;
  });
  const speeds = [0.5, 0.6, 0.7, 0.8, 0.9, 1];
  const a = f.analysis;
  add(body,
    h('div.grid',
      h('div.card', h('div.small.muted', 'Key'), h('div.big-note', { style: { fontSize: '36px' } }, a ? a.key.name : '…'), h('div.small.muted', a ? `Camelot ${a.key.camelot} · confidence ${Math.round(a.key.confidence * 100)}%` : '')),
      h('div.card', h('div.small.muted', 'Tempo'), h('div.big-note', { style: { fontSize: '36px' } }, a ? `${a.bpm} BPM` : '…'), h('div.small.muted', 'Estimated; half or double is possible'))
    ),
    h('section.card', el,
      h('div.row', h('span.small.muted', 'Speed (pitch stays the same)'), ...speeds.map((s) => h('button.btn.sm', { type: 'button', onclick: () => (el.playbackRate = s) }, `${Math.round(s * 100)}%`))),
      h('div.row',
        h('button.btn.sm', { type: 'button', onclick: () => ((loopA = el.currentTime), (loopLbl.textContent = `Loop from ${loopA.toFixed(1)}s`)) }, 'Set loop start'),
        h('button.btn.sm', { type: 'button', onclick: () => { loopB = el.currentTime; if (loopA != null && loopB > loopA) { loopLbl.textContent = `Looping ${loopA.toFixed(1)}–${loopB.toFixed(1)}s`; el.currentTime = loopA; el.play(); } } }, 'Set loop end'),
        h('button.btn.sm.ghost', { type: 'button', onclick: () => ((loopA = loopB = null), (loopLbl.textContent = 'No loop')) }, 'Clear loop'),
        loopLbl),
      a ? h('p.small.muted', `In ${a.key.name}, the chords that usually fit are: ${diatonic(a.key.root, a.key.minor).join(' · ')}. Try them over the loop.`) : null
    ),
    h('section.card', h('h3', 'Play along'), keyboard({ from: 48, to: 76 }).el)
  );
  return () => el.pause();
}
function diatonic(root, minor) {
  const q = minor ? ['m', 'dim', '', 'm', 'm', '', ''] : ['', 'm', 'm', '', '', 'm', 'dim'];
  const sc = scalePcs(root, minor ? 'minor' : 'major');
  return sc.map((p, i) => PRETTY[p] + q[i]);
}
