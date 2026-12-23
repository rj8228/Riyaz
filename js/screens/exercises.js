// Exercise runners shared by lessons and the daily session.
// Each returns a Promise that resolves with { accuracy: 0..1, skipped? }.
import * as input from '../core/input.js';
import * as audio from '../core/audio.js';
import { h, keyboard, feedback, sleep } from '../core/ui.js';
import { parseChord, voiceChord, bassNote, mod12, PRETTY, midiToName, detectChord } from '../core/theory.js';
import * as game from '../core/game.js';
import { sfx, pop } from '../core/fx.js';
import { onLeave, whileHere } from '../core/scope.js';

function shell(box, prompt) {
  const fb = h('div.feedback');
  const actions = h('div.row');
  box.append(h('p.lead', prompt), fb, actions);
  return { fb, actions };
}
function skipBtn(actions, resolve, cleanup) {
  actions.appendChild(h('button.btn.ghost.sm', { type: 'button', onclick: () => (cleanup(), resolve({ accuracy: 0, skipped: true })) }, 'Skip'));
}
const rangeFor = (notes) => {
  const lo = Math.min(...notes, 60),
    hi = Math.max(...notes, 72);
  return { from: Math.min(48, lo - (lo % 12)), to: Math.max(72, hi + (12 - (hi % 12)) % 12) };
};

export function hear(box, step) {
  return new Promise((resolve) => {
    const { fb, actions } = shell(box, step.label || 'Listen');
    const go = () => {
      if (step.chord) {
        audio.play(voiceChord(step.chord), { dur: 1.6 });
        audio.play(bassNote(step.chord), { dur: 1.6 });
      } else if (step.seq) audio.playSequence(step.seq.map((m) => ({ midi: m, beats: 0.5 })), 100);
      else if (step.notes) step.notes.forEach((m, i) => audio.play(m, { when: audio.now() + i * 0.6, dur: 0.55 }));
    };
    const notes = step.chord ? voiceChord(step.chord) : step.seq || step.notes || [];
    const kb = keyboard({ ...rangeFor(notes) });
    kb.target(notes);
    onLeave(() => kb.destroy());
    box.insertBefore(kb.el, fb);
    actions.append(h('button.btn', { type: 'button', onclick: go }, 'Play again'), h('button.btn.primary', { type: 'button', onclick: () => (kb.destroy(), resolve({ accuracy: 1 })) }, 'Got it'));
    feedback(fb, 'Listen, then press Got it.', 'hint');
    setTimeout(go, 250);
  });
}

export function find(box, step) {
  return new Promise((resolve) => {
    const { fb, actions } = shell(box, step.prompt);
    const kb = keyboard({ from: 36, to: 84 });
    box.insertBefore(kb.el, fb);
    const found = new Set();
    let wrong = 0;
    const off = input.on('on', (m) => {
      if (mod12(m) === step.pc && !found.has(m)) {
        found.add(m);
        kb.flash(m, 'hit', 600);
        feedback(fb, `${found.size} of ${step.count}: ${midiToName(m)}`, 'good');
        if (found.size >= step.count) done();
      } else if (mod12(m) !== step.pc) {
        wrong++;
        kb.flash(m, 'miss');
        feedback(fb, `That's ${PRETTY[mod12(m)]}. Look for ${PRETTY[step.pc]}.`, 'bad');
      }
    });
    const cleanup = () => (off(), kb.destroy());
    onLeave(cleanup);
    const done = () => setTimeout(() => (cleanup(), resolve({ accuracy: step.count / (step.count + wrong) })), 500);
    skipBtn(actions, resolve, cleanup);
    feedback(fb, 'Play on your keyboard, the on-screen keys, or the computer keys A–L.', 'hint');
  });
}

/** Play notes in order. Waits for each note (Learning Mode from the old app). */
export function seq(box, step, { showTargets = true } = {}) {
  return new Promise((resolve) => {
    const { fb, actions } = shell(box, step.prompt);
    const notes = step.notes;
    const kb = keyboard({ ...rangeFor(notes) });
    box.insertBefore(kb.el, fb);
    const strip = h('div.pills');
    const chips = notes.map((m) => h('span.pill', PRETTY[mod12(m)]));
    strip.append(...chips);
    box.insertBefore(strip, fb);
    let i = 0,
      wrong = 0;
    const anyOct = step.anyOctave !== false;
    const show = () => {
      chips.forEach((c, k) => (c.className = 'pill' + (k < i ? ' done' : k === i ? ' on' : '')));
      if (showTargets) kb.target(i < notes.length ? [notes[i]] : []);
    };
    show();
    const off = input.on('on', (m) => {
      if (i >= notes.length) return;
      const ok = anyOct ? mod12(m) === mod12(notes[i]) : m === notes[i];
      if (ok) {
        kb.flash(m, 'hit');
        i++;
        show();
        if (i >= notes.length) {
          feedback(fb, wrong === 0 ? 'Perfect!' : `Done, with ${wrong} slip${wrong > 1 ? 's' : ''}.`, 'good');
          sfx(wrong === 0 ? 'great' : 'good');
          if (wrong === 0) pop('Perfect!', { cls: 'combo' });
          setTimeout(() => (cleanup(), resolve({ accuracy: notes.length / (notes.length + wrong) })), 700);
        } else feedback(fb, '', '');
      } else {
        wrong++;
        game.recordNote(mod12(notes[i]), false);
        kb.flash(m, 'miss');
        feedback(fb, `That was ${PRETTY[mod12(m)]}, the next note is ${PRETTY[mod12(notes[i])]}.`, 'bad');
      }
    });
    const cleanup = () => (off(), kb.destroy());
    onLeave(cleanup);
    actions.appendChild(h('button.btn.sm', { type: 'button', onclick: () => audio.playSequence(notes.map((m) => ({ midi: m, beats: 0.5 })), 100) }, 'Hear it'));
    skipBtn(actions, resolve, cleanup);
  });
}

/** Play a chord (any inversion/octave). Keeps going until it's right. */
export function chord(box, step) {
  return new Promise((resolve) => {
    const { fb, actions } = shell(box, step.prompt);
    const c = parseChord(step.chord);
    const notes = voiceChord(c);
    const kb = keyboard({ from: 48, to: 76 });
    kb.target(notes);
    box.insertBefore(kb.el, fb);
    let tries = 0,
      alive = true;
    const cleanup = () => {
      alive = false;
      kb.destroy();
    };
    onLeave(cleanup);
    (async function loop() {
      while (alive) {
        const r = await input.waitFor(notes);
        if (!alive) return;
        tries++;
        game.recordChord(step.chord, r.ok);
        if (r.ok) {
          sfx('good');
          feedback(fb, `Yes! That's ${c.long}.`, 'good');
          await sleep(800);
          if (!alive) return;
          cleanup();
          return resolve({ accuracy: 1 / tries });
        }
        const got = detectChord(r.played);
        const missing = c.pcs.filter((p) => !r.played.map(mod12).includes(p)).map((p) => PRETTY[p]);
        feedback(fb, got ? `That's ${got.name}. ` : missing.length ? `Missing ${missing.join(', ')}. ` : 'An extra note crept in. ', 'bad');
        await new Promise((res) => {
          const off = input.on('off', () => {
            if (input.held().length === 0) off(), res();
          });
        });
      }
    })();
    actions.appendChild(h('button.btn.sm', { type: 'button', onclick: () => audio.play(notes, { dur: 1.4 }) }, 'Hear it'));
    skipBtn(actions, resolve, cleanup);
  });
}

/** Chord changes on beat 1 with a click: the core skill for play & sing. */
export function changes(box, step) {
  return new Promise((resolve) => {
    const { fb, actions } = shell(box, step.prompt);
    const chords = step.chords;
    const bars = step.bars || chords.length * 2;
    const per = step.beatsPerBar || 4;
    const bar = h('div.chordbar', chords.map((c) => h('div.c', c)));
    const dots = h('div.beatdots', Array.from({ length: per }, (_, i) => h('span' + (i === 0 ? '.one' : ''))));
    const kb = keyboard({ from: 48, to: 76 });
    box.insertBefore(h('div.row.between', bar, dots), fb);
    box.insertBefore(kb.el, fb);
    let results = [];
    let curBar = -1;
    const clock = new audio.BeatClock({
      bpm: step.bpm || 60,
      beatsPerBar: per,
      onBeat: (b) => {
        [...dots.children].forEach((d, i) => d.classList.toggle('on', i === ((b % per) + per) % per));
        if (b < 0) return feedback(fb, `Count-in: ${-b}`, 'hint');
        if (b % per === 0) {
          curBar = b / per;
          if (curBar >= bars) return finish();
          const ci = curBar % chords.length;
          [...bar.children].forEach((el, i) => (el.className = 'c' + (i === ci ? ' now' : i === (ci + 1) % chords.length ? ' next' : '')));
          kb.target(voiceChord(chords[ci]));
          if (results[curBar - 1] === undefined && curBar > 0) results[curBar - 1] = { ok: false, late: true };
        }
        if (b % per === per - 1) {
          const nxt = chords[(curBar + 1) % chords.length];
          kb.target(voiceChord(nxt), { cls: 'next' });
        }
      },
    });
    let window0 = [];
    const off = input.on('on', (m, v, t) => {
      if (!clock.running) return;
      window0 = window0.filter((x) => t - x.t < 0.25);
      window0.push({ m, t });
      const { beat, off: o } = clock.offset(t);
      if (beat < 0 || beat % per !== 0) return;
      const barN = beat / per;
      if (barN >= bars || results[barN]?.ok) return;
      const want = parseChord(chords[barN % chords.length]).pcs;
      const now = [...new Set(window0.map((x) => mod12(x.m)))];
      if (want.every((p) => now.includes(p))) {
        results[barN] = { ok: true, off: o };
        const ms = Math.round(o * 1000);
        feedback(fb, Math.abs(ms) < 90 ? 'On the beat!' : ms < 0 ? `${-ms} ms early` : `${ms} ms late`, Math.abs(ms) < 150 ? 'good' : 'hint');
      }
    });
    const cleanup = () => (clock.stop(), off(), kb.destroy());
    onLeave(cleanup);
    const finish = () => {
      clock.stop();
      const good = results.filter((r) => r && r.ok && Math.abs(r.off) < 0.2).length;
      for (let b = 1; b < bars; b++) game.recordChange(chords[(b - 1) % chords.length], chords[b % chords.length], !!(results[b] && results[b].ok && Math.abs(results[b].off) < 0.2));
      if (good >= bars * 0.9) sfx('great');
      feedback(fb, `${good} of ${bars} changes on time.`, good >= bars * 0.7 ? 'good' : 'hint');
      clear(actions);
      actions.append(
        h('button.btn', { type: 'button', onclick: () => (clear(actions), (results = []), start()) }, 'Try again'),
        h('button.btn.primary', { type: 'button', onclick: () => (cleanup(), resolve({ accuracy: good / bars })) }, 'Continue')
      );
    };
    const start = () => {
      feedback(fb, 'Get ready…', 'hint');
      clock.start(per);
      skipBtn(actions, resolve, cleanup);
    };
    const clear = (el) => {
      while (el.firstChild) el.removeChild(el.firstChild);
    };
    actions.append(h('button.btn.primary', { type: 'button', onclick: () => (clear(actions), start()) }, 'Start'), h('span.muted.small', `${step.bpm || 60} BPM · ${bars} bars`));
  });
}

/** Ear: hear a short phrase in C position and play it back. */
export function earPhrase(box, step = {}) {
  const pool = [60, 62, 64, 65, 67];
  const len = step.length || 3;
  const notes = Array.from({ length: len }, () => pool[Math.floor(Math.random() * pool.length)]);
  notes[0] = 60;
  return new Promise((resolve) => {
    const { fb, actions } = shell(box, step.prompt || `Listen to ${len} notes starting on C, then play them back. The keys stay dark: use your ear.`);
    const kb = keyboard({ from: 55, to: 72 });
    kb.target([60], { cls: 'target2' });
    box.insertBefore(kb.el, fb);
    const hearIt = () => audio.playSequence(notes.map((m) => ({ midi: m, beats: 0.6 })), 90);
    let i = 0,
      wrong = 0;
    const off = input.on('on', (m) => {
      if (i >= len) return;
      if (mod12(m) === mod12(notes[i])) {
        kb.flash(m, 'hit');
        i++;
        feedback(fb, `${i} of ${len}`, 'good');
        if (i >= len) setTimeout(() => (cleanup(), resolve({ accuracy: len / (len + wrong) })), 600);
      } else {
        wrong++;
        kb.flash(m, 'miss');
        feedback(fb, wrong >= 3 ? `Hint: note ${i + 1} is ${PRETTY[mod12(notes[i])]}.` : 'Not that one. Hear it again?', 'bad');
      }
    });
    const cleanup = () => (off(), kb.destroy());
    onLeave(cleanup);
    actions.appendChild(h('button.btn', { type: 'button', onclick: hearIt }, 'Hear it again'));
    skipBtn(actions, resolve, cleanup);
    setTimeout(hearIt, 300);
  });
}

export const RUNNERS = { hear, find, seq, chord, changes, ear: earPhrase };
export function run(box, step) {
  const fn = RUNNERS[step.type];
  return fn ? whileHere(fn(box, step)) : Promise.resolve({ accuracy: 1 });
}
