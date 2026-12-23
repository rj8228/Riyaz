// Games: short, replayable rounds that train the same skills as the lessons.
// Note Rain (reading + finding keys), Chord Rush (chord shapes), Echo (ear + memory),
// Ear Duel (intervals and chord colours), Clock Spin (theory at a glance).
import { h, clear, keyboard, clock, sleep } from '../core/ui.js';
import * as input from '../core/input.js';
import * as audio from '../core/audio.js';
import * as store from '../core/store.js';
import * as game from '../core/game.js';
import { pop, sfx, confetti } from '../core/fx.js';
import { PRETTY, mod12, parseChord, voiceChord, scalePcs, INTERVALS, midiToName } from '../core/theory.js';
import { BUILT_IN, parseMelody } from '../data/songs.js';

const GAMES = [
  { id: 'rain', name: 'Note Rain', blurb: 'Notes fall onto the keys. Catch them on time and build a combo. Three misses and the storm wins.', skill: 'Finding notes fast', run: noteRain },
  { id: 'rush', name: 'Chord Rush', blurb: 'A chord name flashes up. Play it before the bar runs out. 60 seconds; faster answers score more.', skill: 'Chord shapes', run: chordRush },
  { id: 'echo', name: 'Echo', blurb: 'Hear a little melody, play it back. Each round adds one note. How long can you go?', skill: 'Ear and memory', run: echo },
  { id: 'ear', name: 'Ear Duel', blurb: 'Name the interval or the chord colour by ear. 60 seconds; streaks score double.', skill: 'Ear training', run: earDuel },
  { id: 'spin', name: 'Clock Spin', blurb: 'A shape lights up on the clock. Name it before time runs out.', skill: 'Theory at a glance', run: clockSpin },
];

export function render(view, [id]) {
  const g = GAMES.find((x) => x.id === id);
  if (g) return playScreen(view, g);
  const highs = store.get().highs || {};
  view.append(
    h('div', h('h1', 'Games'), h('p.lead', 'Two-minute rounds that train the same skills as your lessons, with scores to beat. A round or two a day speeds everything up.')),
    h('div.grid', GAMES.map((x) =>
      h('a.card.game-card', { href: `#/games/${x.id}` },
        h('div.row.between', h('h2', x.name), highs[x.id] ? h('span.chip.gold', `Best ${highs[x.id]}`) : h('span.chip', 'New')),
        h('p.muted', x.blurb),
        h('span.small', { style: { color: 'var(--teal)' } }, `Trains: ${x.skill}`)
      )
    ))
  );
}

function playScreen(view, g) {
  const stage = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } });
  const hud = h('div.hud');
  let stopper = null;
  const intro = () => {
    clear(stage);
    clear(hud);
    const best = store.get().highs?.[g.id] || 0;
    stage.append(h('section.card.hero', h('div.eyebrow', `Trains: ${g.skill}`), h('p.lead', g.blurb), best ? h('p.muted', `Your best: ${best}`) : null,
      h('div.row', h('button.btn.primary', { type: 'button', onclick: go }, 'Play'), h('a.btn.ghost', { href: '#/games' }, 'All games'))));
  };
  async function go() {
    clear(stage);
    clear(hud);
    audio.audioCtx();
    const ctrl = { alive: true };
    stopper = () => (ctrl.alive = false);
    const res = await g.run(stage, hud, ctrl);
    if (!ctrl.alive) return;
    const best = game.setHigh(g.id, res.score);
    if (res.extraHighs) Object.entries(res.extraHighs).forEach(([k, v]) => game.setHigh(k, v));
    game.award(Math.min(60, 5 + Math.round(res.score / (res.xpDiv || 40))), g.name);
    if (best && res.score > 0) {
      confetti(120);
      sfx('level');
    }
    clear(stage);
    stage.append(h('section.card.hero', { style: { alignItems: 'flex-start' } },
      h('div.eyebrow', best && res.score > 0 ? 'New best!' : 'Round over'),
      h('h1', `${res.score} points`),
      res.summary ? h('p.lead', res.summary) : null,
      h('div.row', h('button.btn.primary', { type: 'button', onclick: go }, 'Play again'), h('a.btn', { href: '#/games' }, 'Other games'))));
  }
  view.append(h('div.row.between', h('h1', g.name), hud), stage);
  intro();
  return () => stopper && stopper();
}

const hudItem = (label, val) => {
  const v = h('b', String(val));
  return { el: h('div.stat', v, h('span', label)), set: (x) => (v.textContent = String(x)) };
};
function timerBar() {
  const fill = h('i', { style: { width: '100%' } });
  return { el: h('div.meter.timer', fill), set: (f) => (fill.style.width = Math.max(0, Math.min(1, f)) * 100 + '%') };
}
const learnedChords = () => {
  const d = store.get().lessonsDone;
  const set = ['C', 'G'];
  if (d.u2l2) set.push('F');
  if (d.u2l3) set.push('Am');
  if (d.u3l3) set.push('D', 'Em', 'Dm');
  if (set.length < 4) set.push('F', 'Am');
  return [...new Set(set)];
};

/* ================================================================ Note Rain */
async function noteRain(stage, hud, ctrl) {
  const level = { pool: 'c5' };
  const choose = h('div.pills');
  const sources = [['c5', 'C position (5 notes)'], ['cmaj', 'All white keys'], ['chrom', 'With black keys'], ['ode', 'Song: Ode to Joy'], ['twinkle', 'Song: Twinkle']];
  await new Promise((res) => {
    sources.forEach(([k, n]) => choose.appendChild(h('button.pill', { type: 'button', onclick: () => ((level.pool = k), res()) }, n)));
    stage.append(h('p.muted', 'Pick your notes:'), choose);
  });
  clear(stage);
  // phones show one octave, so each lane stays wide enough to tap
  const small = innerWidth < 600;
  const from = small ? 60 : 55,
    to = small ? 72 : 79;
  const wrap = h('div.rain');
  const cv = h('canvas', { width: 1000, height: 380 });
  wrap.appendChild(cv);
  const kb = keyboard({ from, to, labels: 'name' });
  stage.append(wrap, kb.el);
  const sc = hudItem('score', 0),
    cb = hudItem('combo', 0),
    lv = hudItem('lives', '♥♥♥');
  hud.append(sc.el, cb.el, lv.el);
  const g2 = cv.getContext('2d');
  const W = () => cv.clientWidth,
    H = 380;
  const fit = () => {
    cv.width = cv.clientWidth * devicePixelRatio;
    cv.height = H * devicePixelRatio;
    g2.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  };
  fit();
  const keyX = (m) => {
    const k = kb.el.querySelector(`[data-m="${m}"]`);
    const r = k.getBoundingClientRect(),
      r0 = kb.el.getBoundingClientRect();
    return { x: r.left - r0.left, w: r.width, black: k.classList.contains('black') };
  };
  // note supply
  let melody = null;
  if (level.pool === 'ode' || level.pool === 'twinkle') melody = parseMelody(BUILT_IN.find((s) => s.id === level.pool).melody).filter((n) => n.midi);
  const pools = { c5: [60, 62, 64, 65, 67], cmaj: [60, 62, 64, 65, 67, 69, 71, 72], chrom: Array.from({ length: 13 }, (_, i) => 60 + i) };
  let speed = 1; // notes per second scale
  let fall = 2.6; // seconds from top to hit line
  const notes = [];
  let nextAt = audio.now() + 1.5,
    mi = 0,
    score = 0,
    combo = 0,
    best = 0,
    lives = 3,
    hits = 0,
    misses = 0;
  const hitY = H - 24;
  const spawn = () => {
    const m = melody ? melody[mi % melody.length].midi : pools[level.pool][Math.floor(Math.random() * pools[level.pool].length)];
    const gap = melody ? melody[mi % melody.length].beats * 0.55 : 0.75;
    mi++;
    notes.push({ m, t: nextAt + fall, state: 'live' });
    nextAt += gap / speed;
  };
  const off = input.on('on', (m, v, t) => {
    let bestN = null;
    for (const n of notes) if (n.state === 'live' && Math.abs(n.t - t) < 0.22 && (!bestN || Math.abs(n.t - t) < Math.abs(bestN.t - t)) && n.m === m) bestN = n;
    if (!bestN) for (const n of notes) if (n.state === 'live' && Math.abs(n.t - t) < 0.22 && mod12(n.m) === mod12(m)) bestN = n;
    if (bestN) {
      bestN.state = 'hit';
      const perfect = Math.abs(bestN.t - t) < 0.08;
      combo++;
      hits++;
      best = Math.max(best, combo);
      score += Math.round((perfect ? 100 : 60) * (1 + Math.floor(combo / 10) * 0.5));
      kb.flash(m, 'hit', 200);
      if (combo % 10 === 0) {
        pop(`Combo ×${combo}!`, { cls: 'combo' });
        sfx('good');
        speed = Math.min(2.2, speed + 0.12);
        fall = Math.max(1.5, fall - 0.1);
      }
      game.recordNote(mod12(m), true);
    } else {
      combo = 0;
      kb.flash(m, 'miss', 200);
    }
    sc.set(score);
    cb.set(combo);
  });
  const ac = audio.audioCtx();
  await new Promise((resolve) => {
    const frame = () => {
      if (!ctrl.alive) return resolve();
      const now = ac.currentTime;
      while (nextAt < now + 0.1) spawn();
      g2.clearRect(0, 0, W(), H);
      g2.fillStyle = 'rgba(240,168,60,.25)';
      g2.fillRect(0, hitY - 2, W(), 4);
      for (const n of notes) {
        if (n.state === 'live' && now - n.t > 0.22) {
          n.state = 'miss';
          lives--;
          misses++;
          combo = 0;
          cb.set(0);
          lv.set('♥'.repeat(Math.max(0, lives)) || '–');
          sfx('bad');
          game.recordNote(mod12(n.m), false);
          speed = Math.max(0.8, speed - 0.1);
        }
        if (n.state === 'hit' && now - n.t > 0.3) continue;
        const y = hitY - ((n.t - now) / fall) * hitY;
        if (y < -30 || y > H + 30) continue;
        const k = keyX(n.m);
        g2.fillStyle = n.state === 'hit' ? '#5CC2B5' : n.state === 'miss' ? '#ef7a6a' : k.black ? '#c98320' : '#F0A83C';
        const r = 7,
          x = k.x + 3,
          w = k.w - 6,
          hh = 22;
        g2.beginPath();
        g2.roundRect(x, y - hh, w, hh, r);
        g2.fill();
        g2.fillStyle = '#1a1408';
        g2.font = '600 12px Inter';
        g2.textAlign = 'center';
        if (w > 18) g2.fillText(PRETTY[mod12(n.m)], x + w / 2, y - 7);
      }
      if (lives <= 0) return resolve();
      requestAnimationFrame(frame);
    };
    frame();
  });
  off();
  kb.destroy();
  return { score, extraHighs: { rainCombo: best }, summary: `Best combo ×${best} · ${hits} caught, ${misses} missed. The notes speed up every 10 in a row.`, xpDiv: 60 };
}

/* ================================================================ Chord Rush */
async function chordRush(stage, hud, ctrl) {
  const pool = learnedChords();
  const sc = hudItem('score', 0),
    tm = hudItem('seconds', 60),
    cb = hudItem('streak', 0);
  hud.append(sc.el, cb.el, tm.el);
  const big = h('div.big-note', { style: { fontSize: '96px', textAlign: 'center' } }, '…');
  const long = h('div.muted', { style: { textAlign: 'center' } });
  const bar = timerBar();
  const kb = keyboard({ from: 48, to: 76 });
  const hint = h('label.small.muted', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, h('input', { type: 'checkbox', onchange: (e) => (showHint = e.target.checked) }), 'Show the keys (half points)');
  let showHint = false;
  stage.append(h('section.card', { style: { alignItems: 'center' } }, big, long, bar.el, hint), kb.el);
  const end = performance.now() + 60000;
  let score = 0,
    streak = 0,
    right = 0,
    last = null;
  const clockTick = setInterval(() => tm.set(Math.max(0, Math.ceil((end - performance.now()) / 1000))), 250);
  while (ctrl.alive && performance.now() < end) {
    let c;
    do c = pool[Math.floor(Math.random() * pool.length)];
    while (c === last && pool.length > 1);
    big.textContent = c;
    long.textContent = parseChord(c).long;
    kb.target(showHint ? voiceChord(c) : []);
    const limit = Math.max(2200, 5000 - right * 150);
    const t0 = performance.now();
    const ok = await new Promise((res) => {
      const iv = setInterval(() => {
        const f = 1 - (performance.now() - t0) / limit;
        bar.set(f);
        if (f <= 0 || !ctrl.alive || performance.now() > end) done(false);
      }, 50);
      const off = input.on('on', () =>
        setTimeout(() => {
          const held = input.held().map(mod12);
          const want = parseChord(c).pcs;
          if (held.length >= want.length) {
            if (want.every((p) => held.includes(p))) done(true);
            else if (held.length >= want.length) {
              kb.target(voiceChord(c), { cls: 'miss' });
              setTimeout(() => kb.target([], { cls: 'miss' }), 250);
            }
          }
        }, 40)
      );
      const done = (v) => {
        clearInterval(iv);
        off();
        res(v);
      };
    });
    game.recordChord(c, ok);
    if (last) game.recordChange(last, c, ok);
    if (ok) {
      right++;
      streak++;
      const speedBonus = Math.round(((limit - (performance.now() - t0)) / limit) * 50);
      score += Math.round((50 + speedBonus) * (showHint ? 0.5 : 1) * (1 + Math.floor(streak / 5) * 0.5));
      sfx('good');
      if (streak % 5 === 0) pop(`Streak ×${streak}`, { cls: 'combo' });
    } else {
      streak = 0;
      sfx('bad');
      big.textContent = `${c}: ${parseChord(c).pcs.map((p) => PRETTY[p]).join(' ')}`;
      await sleep(900);
    }
    sc.set(score);
    cb.set(streak);
    last = c;
    // wait for release so the next chord starts clean
    await new Promise((r) => {
      const check = () => (input.held().length === 0 || !ctrl.alive ? r() : setTimeout(check, 50));
      check();
    });
  }
  clearInterval(clockTick);
  kb.destroy();
  return { score, summary: `${right} chords in 60 seconds. Pool: ${pool.join(', ')}. Learn more chords in the Path to widen it.` };
}

/* ================================================================ Echo */
async function echo(stage, hud, ctrl) {
  const sc = hudItem('length', 2),
    lv = hudItem('lives', '♥♥');
  hud.append(sc.el, lv.el);
  const msg = h('div.feedback.hint', 'Listen…');
  const kb = keyboard({ from: 55, to: 79 });
  stage.append(h('section.card', h('p.lead', 'The keys light up while it plays at first. Later rounds go dark: then it is all ear.'), msg), kb.el);
  const easy = [60, 62, 64, 67, 69, 72],
    full = [60, 62, 64, 65, 67, 69, 71, 72];
  let len = 2,
    lives = 2,
    score = 0,
    longest = 0;
  const phrase = [60];
  while (ctrl.alive && lives > 0) {
    const pool = len <= 5 ? easy : full;
    while (phrase.length < len) phrase.push(pool[Math.floor(Math.random() * pool.length)]);
    sc.set(len);
    msg.textContent = 'Listen…';
    msg.className = 'feedback hint';
    const show = len <= 4;
    await sleep(500);
    for (const m of phrase) {
      if (!ctrl.alive) break;
      audio.play(m, { dur: 0.45 });
      if (show) kb.target([m]);
      await sleep(Math.max(380, 600 - len * 15));
      kb.target([]);
    }
    msg.textContent = 'Your turn';
    let i = 0,
      failed = false;
    await new Promise((res) => {
      const off = input.on('on', (m) => {
        if (mod12(m) === mod12(phrase[i])) {
          kb.flash(m, 'hit', 200);
          i++;
          if (i >= phrase.length) (off(), res());
        } else {
          kb.flash(m, 'miss', 300);
          failed = true;
          off();
          res();
        }
      });
      const watch = setInterval(() => !ctrl.alive && (clearInterval(watch), off(), res()), 200);
    });
    if (!ctrl.alive) break;
    if (!failed) {
      longest = Math.max(longest, len);
      score += len * 20;
      sfx(len >= 6 ? 'great' : 'good');
      if (len >= 5) pop(`${len} notes!`, { cls: 'combo' });
      len++;
    } else {
      lives--;
      lv.set('♥'.repeat(lives) || '–');
      sfx('bad');
      msg.textContent = `It was: ${phrase.map((m) => PRETTY[mod12(m)]).join(' ')}`;
      msg.className = 'feedback bad';
      await sleep(1800);
    }
  }
  kb.destroy();
  return { score, extraHighs: { echo: longest }, summary: `Longest phrase: ${longest} notes. Phrases of 4+ play with the keys dark.`, xpDiv: 15 };
}

/* ================================================================ Ear Duel */
async function earDuel(stage, hud, ctrl) {
  const sc = hudItem('score', 0),
    tm = hudItem('seconds', 60),
    cb = hudItem('streak', 0);
  hud.append(sc.el, cb.el, tm.el);
  const q = h('h2', { style: { textAlign: 'center' } });
  const opts = h('div.grid', { style: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } });
  const again = h('button.btn.sm', { type: 'button' }, 'Hear again');
  const card = h('section.card', { style: { alignItems: 'stretch' } }, q, opts, h('div.row', again));
  stage.append(card);
  const ivPool = [3, 4, 5, 7, 12, 2];
  const end = performance.now() + 60000;
  let score = 0,
    streak = 0,
    right = 0,
    total = 0;
  const tick = setInterval(() => tm.set(Math.max(0, Math.ceil((end - performance.now()) / 1000))), 250);
  while (ctrl.alive && performance.now() < end) {
    const kind = Math.random() < 0.6 ? 'interval' : 'chord';
    const base = 55 + Math.floor(Math.random() * 10);
    let answer, choices, playIt;
    if (kind === 'interval') {
      const st = ivPool[Math.floor(Math.random() * ivPool.length)];
      answer = INTERVALS[st].name;
      const others = ivPool.filter((x) => x !== st).sort(() => Math.random() - 0.5).slice(0, 3).map((x) => INTERVALS[x].name);
      choices = [answer, ...others].sort(() => Math.random() - 0.5);
      playIt = () => audio.playSequence([{ midi: base, beats: 0.8 }, { midi: base + st, beats: 1.2 }], 100);
      q.textContent = 'Which interval?';
    } else {
      const minor = Math.random() < 0.5;
      answer = minor ? 'Minor (darker)' : 'Major (brighter)';
      choices = ['Major (brighter)', 'Minor (darker)'];
      playIt = () => audio.play([base, base + (minor ? 3 : 4), base + 7], { dur: 1.4 });
      q.textContent = 'Major or minor?';
    }
    again.onclick = playIt;
    playIt();
    const t0 = performance.now();
    clear(opts);
    const picked = await new Promise((res) => {
      choices.forEach((c) => opts.appendChild(h('button.btn', { type: 'button', style: { minHeight: '64px', fontSize: '17px' }, onclick: () => res(c) }, c)));
      const watch = setInterval(() => (!ctrl.alive || performance.now() > end) && (clearInterval(watch), res(null)), 200);
    });
    if (picked == null) break;
    total++;
    if (picked === answer) {
      right++;
      streak++;
      const fast = Math.max(0, 4000 - (performance.now() - t0)) / 4000;
      score += Math.round((40 + fast * 40) * (streak >= 3 ? 2 : 1));
      sfx('good');
      if (streak === 3) pop('Streak: double points', { cls: 'combo' });
    } else {
      streak = 0;
      sfx('bad');
      q.textContent = `It was ${answer}`;
      playIt();
      await sleep(1400);
    }
    sc.set(score);
    cb.set(streak);
  }
  clearInterval(tick);
  return { score, summary: `${right} of ${total} right. Tip: a 5th sounds open and hollow; a major 3rd sounds bright; a 4th sounds like "Here comes the bride".` };
}

/* ================================================================ Clock Spin */
async function clockSpin(stage, hud, ctrl) {
  const sc = hudItem('score', 0),
    tm = hudItem('seconds', 60);
  hud.append(sc.el, tm.el);
  const clk = clock({ size: 300, lit: [] });
  const opts = h('div.grid', { style: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } });
  const bar = timerBar();
  stage.append(h('section.card', { style: { alignItems: 'center' } }, h('h2', 'Name the shape'), clk.el, bar.el, opts));
  const SH = [
    ['major', [0, 4, 7], ''],
    ['minor', [0, 3, 7], 'm'],
  ];
  const end = performance.now() + 60000;
  let score = 0,
    right = 0;
  const tick = setInterval(() => tm.set(Math.max(0, Math.ceil((end - performance.now()) / 1000))), 250);
  while (ctrl.alive && performance.now() < end) {
    const root = Math.floor(Math.random() * 12);
    const [, steps, suf] = SH[Math.floor(Math.random() * SH.length)];
    const pcs = steps.map((s) => mod12(root + s));
    clk.set(pcs);
    const answer = PRETTY[root] + suf;
    const wrong = new Set();
    while (wrong.size < 3) {
      const r = Math.floor(Math.random() * 12),
        s = SH[Math.floor(Math.random() * SH.length)][2];
      if (PRETTY[r] + s !== answer) wrong.add(PRETTY[r] + s);
    }
    // make one distractor the "same root, other quality" to force reading the shape
    const twin = PRETTY[root] + (suf ? '' : 'm');
    const list = [answer, twin, ...[...wrong].filter((w) => w !== twin).slice(0, 2)].sort(() => Math.random() - 0.5);
    clear(opts);
    const t0 = performance.now();
    const limit = 6000;
    const picked = await new Promise((res) => {
      list.forEach((c) => opts.appendChild(h('button.btn', { type: 'button', style: { minHeight: '56px', fontSize: '18px' }, onclick: () => res(c) }, c)));
      const iv = setInterval(() => {
        const f = 1 - (performance.now() - t0) / limit;
        bar.set(f);
        if (f <= 0 || !ctrl.alive || performance.now() > end) (clearInterval(iv), res(null));
      }, 50);
      opts._iv = iv;
    });
    clearInterval(opts._iv);
    if (!ctrl.alive) break;
    if (picked === answer) {
      right++;
      score += 30 + Math.round(((limit - (performance.now() - t0)) / limit) * 30);
      sfx('good');
      audio.play(voiceChord(answer), { dur: 0.6, velocity: 60 });
    } else {
      sfx('bad');
      pop(answer, { cls: 'combo' });
      await sleep(700);
    }
    sc.set(score);
  }
  clearInterval(tick);
  return { score, summary: `${right} shapes named. The root is where the triangle's long side starts: 4 steps = major, 3 steps = minor.` };
}
export { midiToName, scalePcs };
