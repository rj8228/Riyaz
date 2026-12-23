// Voice training: range finder, pitch match, hold steady, sargam, intervals.
// The mic follows one voice reliably (YIN pitch detection).
import { h, clear, pitchTrace, toast, sleep } from '../core/ui.js';
import * as mic from '../core/mic.js';
import * as audio from '../core/audio.js';
import * as store from '../core/store.js';
import { midiToName, mod12, SARGAM, PRETTY, freqToMidi } from '../core/theory.js';
import * as game from '../core/game.js';
import { onLeave, leave, whileHere } from '../core/scope.js';

const pause = (ms) => whileHere(sleep(ms));
const range = () => {
  const v = store.get().voice;
  return { low: v.low ?? 45, high: v.high ?? 64, set: v.low != null };
};
const saFor = () => {
  const r = range();
  return Math.round(r.low + 3); // Sa a little above your lowest note
};

/** A singing widget: tuner needle, big note, trace. */
function singer(box) {
  const r = range();
  const big = h('div.big-note', '–');
  const sub = h('div.muted', 'Sing when ready');
  const needle = h('div.needle');
  const tuner = h('div.tuner', h('div.mid'), needle);
  const trace = pitchTrace({ low: r.low - 5, high: r.high + 5, width: 640, height: 170 });
  const fb = h('div.feedback');
  box.append(h('div.row', { style: { alignItems: 'flex-end' } }, h('div', big, sub)), tuner, trace.el, fb);
  return { big, sub, needle, trace, fb };
}
async function ensureMic(box) {
  if (mic.isOn()) return true;
  const ok = await mic.start();
  if (!ok) box.prepend(h('div.banner', 'Microphone access was blocked. Allow the mic for this site in your browser settings, then reload.'));
  return ok;
}

/** Sing a target until held within ±tol cents for holdMs. Resolves {ok, secs}. */
function singTarget(ui, target, { holdMs = 700, tol = 45, anyOctave = true, label = null, timeoutMs = 20000 } = {}) {
  ui.trace.setTarget(target);
  ui.sub.textContent = `Target: ${label || midiToName(target)}`;
  return new Promise((resolve) => {
    let inSince = 0;
    const t0 = performance.now();
    const off = mic.listen((f) => {
      ui.trace.push(f.exact);
      if (f.exact == null) {
        inSince = 0;
        return;
      }
      let diff = f.exact - target;
      if (anyOctave) diff = ((((diff + 6) % 12) + 12) % 12) - 6;
      const cents = Math.round(diff * 100);
      ui.big.textContent = PRETTY[mod12(f.midi)];
      ui.needle.style.left = `${50 + Math.max(-50, Math.min(50, cents / 4))}%`;
      if (Math.abs(cents) <= tol) {
        if (!inSince) inSince = performance.now();
        ui.fb.textContent = 'Hold it…';
        ui.fb.className = 'feedback good';
        if (performance.now() - inSince > holdMs) done(true);
      } else {
        inSince = 0;
        ui.fb.textContent = cents < 0 ? `A little low (${cents}¢): lift slightly` : `A little high (+${cents}¢): relax down`;
        ui.fb.className = 'feedback hint';
      }
      if (performance.now() - t0 > timeoutMs) done(false);
    });
    onLeave(off);
    const done = (ok) => {
      off();
      resolve({ ok, secs: (performance.now() - t0) / 1000 });
    };
  });
}

/* ---------------------------------------------------------------- exercises */
export async function rangeFinder(box) {
  if (!(await ensureMic(box))) return { accuracy: 0 };
  const ui = singer(box);
  const measure = (prompt) =>
    new Promise((resolve) => {
      ui.sub.textContent = prompt;
      const vals = [];
      let stable = [];
      const off = mic.listen((f) => {
        ui.trace.push(f.exact);
        if (f.exact == null) return void (stable = []);
        ui.big.textContent = midiToName(f.midi);
        stable.push(f.exact);
        if (stable.length > 40) {
          const s = stable.slice(-40);
          const mean = s.reduce((a, b) => a + b) / s.length;
          if (Math.max(...s) - Math.min(...s) < 0.8) {
            vals.push(Math.round(mean));
            off();
            resolve(Math.round(mean));
          }
        }
      });
      onLeave(off);
    });
  ui.fb.textContent = 'Slide down to your lowest comfortable note (no growling) and hold it for a second.';
  const low = await measure('Lowest comfortable note: hold it');
  toast(`Lowest: ${midiToName(low)}`, 'good');
  await pause(600);
  ui.fb.textContent = 'Now your highest comfortable note, no straining. Hold it.';
  const high = await measure('Highest comfortable note: hold it');
  const lo = Math.min(low, high),
    hi = Math.max(low, high);
  store.update((s) => (s.voice = { low: lo, high: hi }));
  ui.fb.textContent = `Your range: ${midiToName(lo)} to ${midiToName(hi)} (${hi - lo} steps). Songs can now move to a key that fits you.`;
  ui.fb.className = 'feedback good';
  return { accuracy: 1 };
}

export async function pitchMatch(box, count = 5) {
  if (!(await ensureMic(box))) return { accuracy: 0 };
  const ui = singer(box);
  const r = range();
  let ok = 0;
  for (let i = 0; i < count; i++) {
    const target = r.low + 2 + Math.floor(Math.random() * Math.max(3, r.high - r.low - 4));
    ui.fb.textContent = `Note ${i + 1} of ${count}: listen…`;
    ui.fb.className = 'feedback';
    audio.play(target, { dur: 1.2 });
    await pause(1300);
    const res = await singTarget(ui, target, { timeoutMs: 12000 });
    if (res.ok) ok++;
    ui.fb.textContent = res.ok ? 'Matched!' : `That one was ${midiToName(target)}. Next.`;
    ui.fb.className = 'feedback ' + (res.ok ? 'good' : 'bad');
    await pause(700);
  }
  ui.fb.textContent = `${ok} of ${count} matched.`;
  return { accuracy: ok / count };
}

export async function holdSteady(box, secs = 5) {
  if (!(await ensureMic(box))) return { accuracy: 0 };
  const ui = singer(box);
  ui.fb.textContent = `Sing "aa" on any comfortable note and hold it steady for ${secs} seconds.`;
  return new Promise((resolve) => {
    const vals = [];
    let started = 0;
    const off = mic.listen((f) => {
      ui.trace.push(f.exact);
      if (f.exact == null) {
        if (started && vals.length < 20) (vals.length = 0), (started = 0);
        return;
      }
      if (!started) started = performance.now();
      vals.push(f.exact);
      ui.big.textContent = midiToName(f.midi);
      const mean = vals.reduce((a, b) => a + b) / vals.length;
      ui.trace.setTarget(Math.round(mean));
      const cents = Math.round((f.exact - mean) * 100);
      ui.needle.style.left = `${50 + Math.max(-50, Math.min(50, cents / 2))}%`;
      const el = (performance.now() - started) / 1000;
      ui.sub.textContent = `${el.toFixed(1)} s`;
      if (el >= secs) {
        off();
        const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length) * 100;
        const score = Math.max(0, Math.min(1, 1 - (sd - 8) / 40));
        ui.fb.textContent = `Wobble: ±${Math.round(sd)} cents. ${sd < 15 ? 'Very steady!' : sd < 30 ? 'Good. Support from the belly keeps it steadier.' : 'Keep a steady flow of air; try a slightly lower note.'}`;
        ui.fb.className = 'feedback ' + (sd < 30 ? 'good' : 'hint');
        resolve({ accuracy: score });
      }
    });
    onLeave(off);
  });
}

export async function sargam(box) {
  if (!(await ensureMic(box))) return { accuracy: 0 };
  const sa = saFor();
  const steps = [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0];
  const names = steps.map((s) => (s === 12 ? "Sa'" : SARGAM[s]));
  const strip = h('div.pills', names.map((n) => h('span.pill', n)));
  box.appendChild(strip);
  const ui = singer(box);
  // tanpura-like drone: Sa and Pa, softly, every 2.4 s
  const drone = setInterval(() => audio.play([sa - 12, sa - 5], { dur: 2.2, velocity: 30 }), 2400);
  onLeave(() => clearInterval(drone));
  audio.play([sa - 12, sa - 5], { dur: 2.2, velocity: 30 });
  let ok = 0;
  for (let i = 0; i < steps.length; i++) {
    [...strip.children].forEach((c, k) => (c.className = 'pill' + (k < i ? ' done' : k === i ? ' on' : '')));
    const target = sa + steps[i];
    audio.play(target, { dur: 0.7, velocity: 60 });
    const res = await singTarget(ui, target, { label: `${names[i]} (${midiToName(target)})`, holdMs: 500, timeoutMs: 10000, anyOctave: false });
    if (res.ok) ok++;
  }
  clearInterval(drone);
  [...strip.children].forEach((c) => (c.className = 'pill done'));
  ui.fb.textContent = `${ok} of ${steps.length} notes in tune. Sa was ${midiToName(sa)}.`;
  ui.fb.className = 'feedback good';
  return { accuracy: ok / steps.length };
}

export async function intervals(box) {
  if (!(await ensureMic(box))) return { accuracy: 0 };
  const ui = singer(box);
  const sa = saFor();
  const tasks = [
    [4, 'a major 3rd (Ga)'],
    [7, 'a 5th (Pa)'],
    [5, 'a 4th (Ma)'],
    [12, 'an octave (high Sa)'],
  ];
  let ok = 0;
  for (const [st, name] of tasks) {
    ui.fb.textContent = `Hear Sa, then sing ${name} above it.`;
    ui.fb.className = 'feedback';
    audio.play(sa, { dur: 1 });
    await pause(1200);
    const res = await singTarget(ui, sa + st, { label: name, timeoutMs: 12000, anyOctave: false });
    if (res.ok) ok++;
    else {
      ui.fb.textContent = 'Here it is:';
      audio.playSequence([{ midi: sa, beats: 1 }, { midi: sa + st, beats: 1.5 }], 90);
      await pause(2000);
    }
  }
  ui.fb.textContent = `${ok} of ${tasks.length} intervals sung in tune.`;
  return { accuracy: ok / tasks.length };
}

/* ---------------------------------------------------------------- session hook */
export function sessionStep(card, step) {
  const fn = { 'voice-hold': holdSteady, 'voice-match': (b) => pitchMatch(b, 4), 'voice-sargam': sargam, 'voice-interval': intervals }[step.kind] || holdSteady;
  return whileHere(fn(card));
}

/* ---------------------------------------------------------------- screen */
const TABS = [
  ['range', 'Find my range', rangeFinder, 'Two notes: your lowest and highest comfortable pitch. Songs then move into a key that fits you.'],
  ['match', 'Pitch match', (b) => pitchMatch(b, 5), 'Hear a note, sing it back. Any octave counts.'],
  ['hold', 'Hold steady', holdSteady, 'Sing one long note and watch the wobble. The base of good singing.'],
  ['sargam', 'Sargam', sargam, 'Sa Re Ga Ma Pa Dha Ni Sa over a drone, up and down. Sa is set from your range.'],
  ['intervals', 'Intervals', intervals, 'Sing a 3rd, 5th, 4th and octave above Sa: the same distances as the clock.'],
];
export function render(view) {
  let tab = range().set ? 'match' : 'range';
  const pills = h('div.pills');
  const stage = h('section.card');
  const r = range();
  const rangeLbl = h('span.chip' + (r.set ? '.teal' : ''), r.set ? `Your range: ${midiToName(r.low)}–${midiToName(r.high)}` : 'Range not set yet');
  let token = 0;
  const draw = async () => {
    const my = ++token;
    leave(); // stop the exercise from the last tab
    audio.allOff();
    clear(pills);
    TABS.forEach(([id, n]) => pills.appendChild(h('button.pill' + (id === tab ? '.on' : ''), { type: 'button', onclick: () => ((tab = id), draw()) }, n)));
    clear(stage);
    const t = TABS.find((x) => x[0] === tab);
    const start = h('button.btn.primary', { type: 'button', onclick: async () => { start.remove(); const r = await whileHere(t[2](stage)); if (my === token && r) game.award(5 + Math.round((r.accuracy || 0) * 20), 'voice'); if (my === token) stage.appendChild(h('button.btn', { type: 'button', onclick: draw }, 'Again')); } }, 'Start');
    stage.append(h('h2', t[1]), h('p.muted', t[3]), start);
  };
  draw();
  view.append(
    h('div.row.between', h('div', h('h1', 'Voice training'), h('p.lead', 'Your voice is the easiest instrument for the mic to follow. A few minutes a day builds pitch, range and steadiness.')), rangeLbl),
    h('p.small.muted', 'Use headphones or keep the volume low so the mic hears you, not the app.'),
    pills,
    stage
  );
  return () => {
    token++;
    mic.stop();
  };
}
export { freqToMidi };
