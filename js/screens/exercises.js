// Exercise runners shared by lessons and the daily session.
// Each returns a Promise that resolves with { accuracy: 0..1, skipped? }.
import * as input from '../core/input.js';
import * as audio from '../core/audio.js';
import { h, keyboard, feedback, sleep } from '../core/ui.js';
import { parseChord, voiceChord, bassNote, mod12, PRETTY, midiToName, detectChord } from '../core/theory.js';
import * as game from '../core/game.js';
import { sfx, pop } from '../core/fx.js';
import { onLeave, whileHere } from '../core/scope.js';
import { noteView, reveal } from '../core/notes.js';
import * as log from '../core/log.js';
import { coach } from '../core/coach.js';
import { fixer } from '../core/fix.js';

// Nothing here needs a click to move on: playing the right thing does it.
function shell(box, prompt) {
  const fb = h('div.feedback');
  const actions = h('div.row');
  const bar = h('div.row.between', fb);
  box.append(h('p.lead', prompt), bar, actions);
  return { fb, actions, bar };
}
/** Sheet music, falling notes and the piano for a list of events. */
function stage(box, { bar, actions }, events, range, per = 4) {
  const kb = keyboard(range);
  const view = noteView(kb, events, { per });
  bar.appendChild(view.tools);
  box.insertBefore(view.el, actions);
  box.insertBefore(kb.el, actions);
  reveal(bar, kb);
  return { kb, view, close: () => (view.destroy(), kb.destroy()) };
}
function skipBtn(actions, resolve, cleanup) {
  actions.appendChild(h('button.btn.ghost.sm', { type: 'button', onclick: () => (cleanup(), resolve({ accuracy: 0, skipped: true })) }, 'Skip'));
}
const rangeFor = (notes) => {
  const lo = Math.min(...notes, 60),
    hi = Math.max(...notes, 72);
  return { from: Math.min(48, lo - (lo % 12)), to: Math.max(72, hi + (12 - (hi % 12)) % 12) };
};

/** Listen, then copy it. Copying it moves on; so does waiting, if nobody plays. */
export function hear(box, step) {
  return new Promise((resolve) => {
    const ui = shell(box, step.label || 'Listen');
    const { fb, actions } = ui;
    const together = !!step.chord;
    const notes = together ? voiceChord(step.chord) : step.seq || step.notes || [];
    const gap = step.seq ? 0.6 : 0.8; // seconds per note
    const events = together ? [{ notes, beats: 4, label: step.chord }] : notes.map((m) => ({ notes: [m], beats: 1 }));
    const { kb, view, close } = stage(box, ui, events, rangeFor(notes));
    let i = 0,
      idle = null,
      later = null,
      touched = false,
      over = false;
    const left = new Set();
    const want = () => {
      kb.target(together ? notes : [notes[i]]);
      view.at(i);
    };
    const finish = () => {
      if (over) return;
      over = true;
      close();
      cleanup();
      resolve({ accuracy: 1 });
    };
    const go = () => {
      clearTimeout(idle);
      clearTimeout(later);
      audio.allOff();
      const t0 = audio.now() + 0.15;
      if (together) audio.play([...notes, bassNote(step.chord)], { when: t0, dur: 1.6 });
      else notes.forEach((m, k) => audio.play(m, { when: t0 + k * gap, dur: gap * 0.95 }));
      const length = together ? 1.6 : notes.length * gap;
      if (!touched) view.follow(() => (audio.now() - t0) / (together ? 0.4 : gap));
      feedback(fb, 'Listen…', 'hint');
      later = setTimeout(() => {
        if (touched) return;
        want();
        feedback(fb, 'Your turn: play it back.', 'hint');
        idle = setTimeout(finish, 9000);
      }, length * 1000 + 250);
    };
    const off = input.on('on', (m) => {
      if (over || i >= notes.length) return;
      clearTimeout(idle);
      if (!touched) (touched = true), want();
      if (together) {
        if (notes.map(mod12).includes(mod12(m))) kb.flash(m, 'hit'), left.add(mod12(m));
        if (left.size < notes.length) return;
        i = notes.length;
      } else if (mod12(m) === mod12(notes[i])) {
        kb.flash(m, 'hit');
        i++;
        if (i < notes.length) return want();
      } else return feedback(fb, `Next is ${PRETTY[mod12(notes[i])]}.`, 'hint');
      view.at(events.length);
      feedback(fb, 'That\'s it!', 'good');
      setTimeout(finish, 450);
    });
    const cleanup = () => {
      clearTimeout(idle);
      clearTimeout(later);
      off();
    };
    onLeave(() => (cleanup(), close()));
    actions.append(h('button.btn.sm', { type: 'button', onclick: go }, 'Play again'), h('button.btn.ghost.sm', { type: 'button', onclick: finish }, 'Skip'));
    kb.target(notes);
    const start = setTimeout(go, 250);
    onLeave(() => clearTimeout(start));
  });
}

export function find(box, step) {
  return new Promise((resolve) => {
    const { fb, actions } = shell(box, step.prompt);
    const kb = keyboard({ from: 36, to: 84 });
    box.insertBefore(kb.el, actions);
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
export const seq = (box, step) => playEvents(box, { ...step, events: step.notes.map((m) => ({ notes: [m], beats: step.beats || 1 })) });

/**
 * Play a list of events (notes, chords, or both hands), waiting for each one.
 * Any octave counts. Resolves as soon as the last one is right.
 */
export function playEvents(box, { events, prompt, per = 4 }) {
  return new Promise((resolve) => {
    const ui = shell(box, prompt);
    const { fb, actions } = ui;
    const all = (e) => [...e.notes, ...(e.lh || [])];
    const { kb, view, close } = stage(box, ui, events, rangeFor(events.flatMap(all)), per);
    const c = coach();
    box.insertBefore(c.el, kb.el);
    const fix = fixer(events.length);
    let i = 0,
      wrong = 0,
      slipped = false,
      need = [],
      got = [];
    const names = (ms) => ms.map((m) => PRETTY[mod12(m)]).join(' ');
    const show = () => {
      slipped = false;
      need = events[i] ? all(events[i]) : [];
      got = [];
      kb.target(need);
      kb.target(events[i + 1] ? all(events[i + 1]) : [], { cls: 'next' });
      view.at(i);
    };
    show();
    const off = input.on('on', (m, v, t, source) => {
      if (i >= events.length) return;
      const k = need.findIndex((n) => mod12(n) === mod12(m));
      if (k < 0) {
        // a note of this chord played twice is not a mistake
        if (all(events[i]).some((n) => mod12(n) === mod12(m))) return;
        if (!fix.on) wrong++;
        if (!slipped) log.slip(need[0], m);
        slipped = true;
        game.recordNote(mod12(need[0]), false);
        kb.flash(m, 'miss');
        view.wrong(m);
        view.mark(i, false);
        return feedback(fb, `That was ${PRETTY[mod12(m)]}. ${need.length > 1 ? 'You need' : 'Next is'} ${names(need)}.`, 'bad');
      }
      kb.flash(m, 'hit');
      need.splice(k, 1);
      got.push({ m, v, t: performance.now(), midi: source === 'midi' });
      if (need.length) return;
      if (!slipped) log.hit();
      c.hit(events[i].beats, got);
      view.mark(i, true);
      const to = fix.next(i, slipped);
      i = to.i;
      if (to.loop) view.unmark();
      show();
      if (i < events.length) return feedback(fb, to.say || '', to.loop ? 'hint' : 'good');
      const accuracy = events.length / (events.length + wrong);
      const advice = c.advice(accuracy);
      c.say(advice);
      feedback(fb, wrong === 0 ? 'Perfect!' : `Done, with ${wrong} slip${wrong > 1 ? 's' : ''}.`, 'good');
      sfx(wrong === 0 ? 'great' : 'good');
      if (wrong === 0) pop('Perfect!', { cls: 'combo' });
      setTimeout(() => (cleanup(), resolve({ accuracy, advice })), 900);
    });
    const cleanup = () => (off(), close());
    onLeave(cleanup);
    const hearIt = () => {
      let at = audio.now() + 0.05;
      for (const e of events) {
        audio.play(all(e), { when: at, dur: e.beats * 0.55 });
        at += e.beats * 0.6;
      }
    };
    actions.appendChild(h('button.btn.sm', { type: 'button', onclick: hearIt }, 'Hear it'));
    skipBtn(actions, resolve, cleanup);
  });
}

/** Play a chord (any inversion/octave). Keeps going until it's right. */
export function chord(box, step) {
  return new Promise((resolve) => {
    const ui = shell(box, step.prompt);
    const { fb, actions } = ui;
    const c = parseChord(step.chord);
    const notes = voiceChord(c);
    const { kb, view, close } = stage(box, ui, [{ notes, beats: 4, label: step.chord }], { from: 48, to: 79 });
    kb.target(notes);
    let tries = 0,
      alive = true;
    const cleanup = () => {
      alive = false;
      close();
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
          view.mark(0, true);
          feedback(fb, `Yes! That's ${c.long}.`, 'good');
          await sleep(800);
          if (!alive) return;
          cleanup();
          return resolve({ accuracy: 1 / tries });
        }
        const got = detectChord(r.played);
        r.played.filter((m) => !c.pcs.includes(mod12(m))).forEach((m) => (kb.flash(m, 'miss'), view.wrong(m)));
        const missing = c.pcs.filter((p) => !r.played.map(mod12).includes(p)).map((p) => PRETTY[p]);
        feedback(fb, `${got ? `That's ${got.name}.` : missing.length ? `Missing ${missing.join(', ')}.` : 'An extra note crept in.'} ${step.chord} is ${c.pcs.map((p) => PRETTY[p]).join(' ')}.`, 'bad');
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
    const ui = shell(box, step.prompt);
    const { fb, actions } = ui;
    const chords = step.chords;
    const bars = step.bars || chords.length * 2;
    const per = step.beatsPerBar || 4;
    const bar = h('div.chordbar', chords.map((c) => h('div.c', c)));
    const dots = h('div.beatdots', Array.from({ length: per }, (_, i) => h('span' + (i === 0 ? '.one' : ''))));
    box.insertBefore(h('div.row.between', bar, dots), ui.bar);
    const events = Array.from({ length: bars }, (_, i) => ({ notes: voiceChord(chords[i % chords.length]), beats: per, label: chords[i % chords.length] }));
    const { kb, view, close } = stage(box, ui, events, { from: 48, to: 79 }, per);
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
          if (results[curBar - 1] === undefined && curBar > 0) (results[curBar - 1] = { ok: false, late: true }), view.mark(curBar - 1, false);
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
        view.mark(barN, true);
        const ms = Math.round(o * 1000);
        feedback(fb, Math.abs(ms) < 90 ? 'On the beat!' : ms < 0 ? `${-ms} ms early` : `${ms} ms late`, Math.abs(ms) < 150 ? 'good' : 'hint');
      }
    });
    let waiting = null,
      moveOn = null;
    const cleanup = () => (clock.stop(), off(), waiting?.(), clearTimeout(moveOn), close());
    onLeave(cleanup);
    const finish = () => {
      clock.stop();
      const good = results.filter((r) => r && r.ok && Math.abs(r.off) < 0.2).length;
      for (let b = 1; b < bars; b++) game.recordChange(chords[(b - 1) % chords.length], chords[b % chords.length], !!(results[b] && results[b].ok && Math.abs(results[b].off) < 0.2));
      if (good >= bars * 0.9) sfx('great');
      const pass = good >= bars * 0.7;
      feedback(fb, `${good} of ${bars} changes on time. ${pass ? 'Moving on…' : `Once more: play ${chords[0]} to start.`}`, pass ? 'good' : 'hint');
      view.at(bars);
      clear(actions);
      const next = () => (cleanup(), resolve({ accuracy: good / bars }));
      if (pass) moveOn = setTimeout(next, 2200);
      else ready();
      actions.append(
        h('button.btn', { type: 'button', onclick: () => start() }, 'Try again'),
        h('button.btn.primary', { type: 'button', onclick: next }, 'Continue')
      );
    };
    // playing the first chord starts the count-in, so your hands stay on the keys
    const ready = () => {
      kb.target(events[0].notes);
      waiting = input.whenPlayed(events[0].notes, start);
    };
    const start = () => {
      waiting?.();
      clearTimeout(moveOn);
      clear(actions);
      results = [];
      view.unmark();
      view.follow(() => clock.pos ?? 0);
      feedback(fb, 'Get ready…', 'hint');
      clock.start(per);
      skipBtn(actions, resolve, cleanup);
    };
    const clear = (el) => {
      while (el.firstChild) el.removeChild(el.firstChild);
    };
    actions.append(h('button.btn', { type: 'button', onclick: () => start() }, 'Start'), h('span.muted.small', `${step.bpm || 60} BPM · ${bars} bars`));
    feedback(fb, `Play ${chords[0]} to start.`, 'hint');
    view.at(0);
    ready();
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
    box.insertBefore(kb.el, actions);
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

export const RUNNERS = { hear, find, seq, events: playEvents, chord, changes, ear: earPhrase };
export function run(box, step) {
  const fn = RUNNERS[step.type];
  return fn ? whileHere(fn(box, step)) : Promise.resolve({ accuracy: 1 });
}
