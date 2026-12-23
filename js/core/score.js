// Real scores: reads MusicXML into notes to play, and draws it as sheet music.
import { h } from './ui.js';

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const kid = (el, name) => [...el.children].find((c) => c.tagName === name);
const text = (el, name) => kid(el, name)?.textContent;

/**
 * MusicXML text → { notes, teacher, length, beats, beatType, measures }.
 * notes: { m, hand: 'R'|'L', t, dur, bar, at, finger, grace } with repeats played out.
 * t and dur are in quarter notes; bar and at say where the note is printed.
 */
export function readScore(xml, { hand = null } = {}) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const parts = [...doc.querySelectorAll('score-partwise > part')];
  const teacherId = [...doc.querySelectorAll('score-part')].find((p) => text(p, 'part-name') === 'Teacher')?.id;
  const mine = parts.find((p) => p.id !== teacherId);
  const bars = readBars(mine);
  const order = playOrder(bars);
  const starts = [];
  let t = 0;
  for (const i of order) starts.push(t), (t += bars[i].length);
  const time = mine.querySelector('time');
  const tr = teacherId ? readBars(parts.find((p) => p.id === teacherId)) : null;
  return {
    notes: unroll(bars, order, starts, (n) => hand || (n.staff === 2 ? 'L' : 'R')),
    teacher: tr ? unroll(tr, order, starts, () => 'T').filter((n) => !n.grace) : [],
    length: t,
    beats: +text(time, 'beats'),
    beatType: +text(time, 'beat-type'),
    // the first bar can be an upbeat: how much of a bar is missing before it
    pickup: Math.max(0, (+text(time, 'beats') * 4) / +text(time, 'beat-type') - bars[order[0]].length),
    bars: bars.length,
  };
}

function readBars(part) {
  let div = 1;
  return [...part.children].filter((c) => c.tagName === 'measure').map((mEl) => {
    const bar = { notes: [], length: 0, forward: false, backward: 0, endStart: null, endStop: false };
    let at = 0,
      last = 0;
    for (const el of mEl.children) {
      if (el.tagName === 'attributes') div = +(text(el, 'divisions') || div);
      else if (el.tagName === 'backup') at -= +text(el, 'duration') / div;
      else if (el.tagName === 'forward') at += +text(el, 'duration') / div;
      else if (el.tagName === 'barline') {
        const r = kid(el, 'repeat');
        if (r?.getAttribute('direction') === 'forward') bar.forward = true;
        if (r?.getAttribute('direction') === 'backward') bar.backward = +(r.getAttribute('times') || 2);
        const e = kid(el, 'ending');
        if (e?.getAttribute('type') === 'start') bar.endStart = e.getAttribute('number').split(',').map(Number);
        else if (e) bar.endStop = true;
      } else if (el.tagName === 'note') {
        const grace = !!kid(el, 'grace');
        const dur = grace ? 0 : +text(el, 'duration') / div;
        const chord = !!kid(el, 'chord');
        const on = chord ? last : at;
        const p = kid(el, 'pitch');
        if (p) {
          const ties = [...el.children].filter((c) => c.tagName === 'tie').map((c) => c.getAttribute('type'));
          bar.notes.push({
            m: STEP[text(p, 'step')] + +(text(p, 'alter') || 0) + (+text(p, 'octave') + 1) * 12,
            staff: +(text(el, 'staff') || 1),
            at: on,
            dur,
            grace,
            tieStop: ties.includes('stop'),
            tieStart: ties.includes('start'),
            finger: el.querySelector('fingering')?.textContent || '',
          });
        }
        last = on;
        if (!chord) at += dur;
      }
      bar.length = Math.max(bar.length, at);
    }
    return bar;
  });
}

/** Bar numbers in the order they are played, with repeats and endings. */
export function playOrder(bars) {
  const out = [];
  let start = 0,
    pass = 1,
    ending = null;
  for (let i = 0; i < bars.length && out.length < 2000; ) {
    const b = bars[i];
    if (b.forward && i !== start) (start = i), (pass = 1);
    if (b.endStart) ending = b.endStart;
    const skip = ending && !ending.includes(pass);
    if (!skip) out.push(i);
    if (b.endStop) ending = null;
    if (b.backward && !skip) {
      if (pass < b.backward) {
        pass++;
        i = start;
        ending = null;
        continue;
      }
      // another ending may follow this one
      if (!bars[i + 1]?.endStart) (start = i + 1), (pass = 1);
    }
    i++;
  }
  return out;
}

function unroll(bars, order, starts, handOf) {
  const out = [];
  const tied = new Map(); // pitch and staff → the note being held
  order.forEach((bar, k) => {
    for (const n of [...bars[bar].notes].sort((a, b) => a.at - b.at)) {
      const key = n.m + ':' + n.staff;
      const t = starts[k] + n.at;
      const open = tied.get(key);
      if (n.tieStop && open && Math.abs(open.t + open.dur - t) < 0.01) {
        open.dur += n.dur;
        if (!n.tieStart) tied.delete(key);
        continue;
      }
      const note = { m: n.m, hand: handOf(n), t, dur: n.dur, bar, at: n.at, staff: n.staff, finger: n.finger, grace: n.grace };
      out.push(note);
      if (n.tieStart) tied.set(key, note);
    }
  });
  return out.sort((a, b) => a.t - b.t || a.m - b.m);
}

/** Group notes that start together: [{ t, dur, notes, graces }]. */
export function stepsOf(notes) {
  const steps = [];
  for (const n of notes) {
    let s = steps.at(-1);
    if (!s || n.t - s.t > 0.01) steps.push((s = { t: n.t, notes: [], graces: [], bar: n.bar, at: n.at }));
    if (n.grace) s.graces.push(n.m);
    else if (!s.notes.some((x) => x.m === n.m)) s.notes.push(n);
  }
  const real = steps.filter((s) => s.notes.length);
  real.forEach((s, i) => (s.dur = (real[i + 1]?.t ?? s.t + Math.max(...s.notes.map((n) => n.dur))) - s.t));
  return real;
}

/* ------------------------------------------------------------------ drawing */
let library = null;
function loadLibrary() {
  library ??= new Promise((resolve, reject) => {
    const s = h('script', { src: 'js/vendor/opensheetmusicdisplay.min.js' });
    s.onload = () => resolve(window.opensheetmusicdisplay);
    s.onerror = () => ((library = null), reject(new Error('The sheet music could not load. Check your connection and reload.')));
    document.head.appendChild(s);
  });
  return library;
}

/** Sheet music with a marker for the notes to play now. */
export async function drawScore(xml) {
  const { OpenSheetMusicDisplay } = await loadLibrary();
  // the teacher's part is played, not shown
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  for (const p of doc.querySelectorAll('score-part')) {
    if (text(p, 'part-name') !== 'Teacher') continue;
    doc.querySelector(`part[id="${p.id}"]`)?.remove();
    p.remove();
  }
  const clean = new XMLSerializer().serializeToString(doc);
  const paper = h('div.paper-in');
  const now = h('div.paper-now.hidden');
  const el = h('div.paper', { role: 'img', 'aria-label': 'Sheet music' }, h('div.paper-page', now, paper));
  const osmd = new OpenSheetMusicDisplay(paper, {
    autoResize: false,
    backend: 'svg',
    drawTitle: false,
    drawSubtitle: false,
    drawComposer: false,
    drawLyricist: false,
    drawCredits: false,
    drawPartNames: false,
    drawPartAbbreviations: false,
    drawFingerings: true,
  });
  await osmd.load(clean);
  let places = new Map();
  let width = 0;
  let shown = null;

  function render() {
    width = el.clientWidth;
    if (!width) return;
    osmd.zoom = width < 560 ? 0.75 : 0.95;
    osmd.render();
    const unit = 10 * osmd.zoom;
    places = new Map();
    osmd.GraphicSheet.MeasureList.forEach((staves, bar) =>
      staves.forEach((gm, staff) => {
        if (!gm) return;
        const sys = gm.ParentMusicSystem;
        const top = sys.PositionAndShape.AbsolutePosition.y * unit;
        const lines = sys.StaffLines;
        const end = lines.at(-1).PositionAndShape.AbsolutePosition.y * unit + 4 * unit;
        for (const e of gm.staffEntries) {
          const key = `${bar}|${Math.round(e.relInMeasureTimestamp.RealValue * 384)}`;
          const p = places.get(key) || { x: e.PositionAndShape.AbsolutePosition.x * unit, top, end, notes: [] };
          for (const v of e.graphicalVoiceEntries) for (const n of v.notes) if (n.sourceNote.Pitch) p.notes.push({ m: n.sourceNote.halfTone + 12, staff: staff + 1, n });
          places.set(key, p);
        }
      })
    );
    if (shown) api.at(shown);
  }
  const place = (s) => places.get(`${s.bar}|${Math.round(s.at * 96)}`);
  const api = {
    el,
    osmd,
    render,
    places: () => places,
    /** Mark where the player is, and keep that line of music in view. */
    at(step) {
      shown = step;
      const p = step && place(step);
      now.classList.toggle('hidden', !p);
      if (!p) return;
      Object.assign(now.style, { left: p.x - 14 + 'px', top: p.top - 14 + 'px', height: p.end - p.top + 28 + 'px' });
      const want = Math.max(0, p.top - 34);
      const seen = p.top - 20 >= el.scrollTop && p.end + 20 <= el.scrollTop + el.clientHeight;
      if (!seen) el.scrollTo({ top: want, behavior: 'smooth' });
    },
    /** Colour notes: 'ok', 'miss' or '' to clear. */
    mark(step, notes, cls) {
      const p = place(step);
      if (!p) return;
      for (const x of p.notes) if (notes.some((n) => n.m === x.m && n.staff === x.staff)) for (const g of heads(x.n)) (g.classList.remove('ok', 'miss'), cls && g.classList.add(cls));
    },
    clear: () => el.querySelectorAll('.ok, .miss').forEach((g) => g.classList.remove('ok', 'miss')),
  };
  const heads = (n) => {
    const g = n.getNoteheadSVGs?.().filter(Boolean);
    return g?.length ? g : [n.getSVGGElement?.()].filter(Boolean);
  };
  const size = new ResizeObserver(() => el.clientWidth && Math.abs(el.clientWidth - width) > 4 && render());
  size.observe(el);
  api.destroy = () => size.disconnect();
  return api;
}
