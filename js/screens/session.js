// The daily riyaz: five steps, back to back, then a short recap.
import { h, clear } from '../core/ui.js';
import * as store from '../core/store.js';
import { todaysPlan } from './plan.js';
import { run } from './exercises.js';
import { runLesson } from './lesson.js';
import { lessonById } from '../data/lessons.js';
import * as game from '../core/game.js';
import { confetti, sfx } from '../core/fx.js';

export async function render(view) {
  const plan = todaysPlan();
  const t0 = Date.now();
  let alive = true;
  const bar = h('div.progress', plan.steps.map(() => h('span')));
  const labels = h('div.row', { style: { gap: '8px', flex: '1', minWidth: '280px' } });
  const timer = h('span', { style: { font: "600 18px 'Space Grotesk'" } });
  const exit = h('a.small.muted', { href: '#/' }, 'Exit session');
  const stage = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '18px' } });
  view.append(h('header.row', exit, h('div', { style: { flex: 1, minWidth: '260px', display: 'flex', flexDirection: 'column', gap: '6px' } }, bar, labels), timer), stage);
  const planned = plan.steps.reduce((a, s) => a + s.mins, 0) * 60;
  const tick = setInterval(() => {
    const left = Math.max(0, planned - Math.round((Date.now() - t0) / 1000));
    timer.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`;
  }, 500);
  plan.steps.forEach((s, i) => labels.appendChild(h('span.small.muted', { style: { flex: 1 } }, `${i + 1} · ${s.name}`)));

  const results = [];
  for (let i = 0; i < plan.steps.length && alive; i++) {
    [...bar.children].forEach((s, k) => (s.className = k < i ? 'done' : k === i ? 'now' : ''));
    [...labels.children].forEach((s, k) => (s.style.color = k === i ? 'var(--saffron)' : k < i ? 'var(--teal)' : ''));
    clear(stage);
    const step = plan.steps[i];
    const r = await runStep(stage, step);
    if (!alive) return;
    results.push(r?.accuracy ?? 1);
  }
  clearInterval(tick);
  if (!alive) return;
  [...bar.children].forEach((s) => (s.className = 'done'));
  const minutes = Math.max(1, Math.round((Date.now() - t0) / 60000));
  const acc = Math.round((results.reduce((a, b) => a + b, 0) / results.length) * 100);
  store.logSession(minutes, plan.steps.length, acc);
  confetti(120);
  sfx('level');
  game.award(40 + Math.round(acc / 5), 'riyaz done');
  clear(stage);
  stage.appendChild(
    h('section.card.hero', { style: { alignItems: 'flex-start' } },
      h('div.eyebrow', 'Riyaz complete'),
      h('h1', `${minutes} minute${minutes > 1 ? 's' : ''} · ${acc}% accuracy`),
      h('p.lead', `Streak: ${store.streak()} day${store.streak() === 1 ? '' : 's'}. ${acc >= 85 ? 'Strong session: tomorrow moves you forward.' : 'Good work. Slips today become reviews in the next few days.'}`),
      h('div.row', h('a.btn.primary', { href: '#/' }, 'Back to Today'), h('a.btn', { href: '#/songs' }, 'Play a song'))
    )
  );
  return () => {
    alive = false;
    clearInterval(tick);
  };
}

async function runStep(stage, step) {
  const card = h('section.card');
  const head = h('div', h('div.eyebrow', step.name), h('h2', step.desc));
  switch (step.kind) {
    case 'warmup':
      stage.append(head, card);
      return run(card, { type: 'seq', notes: step.warm.notes, prompt: `${step.warm.title}. Steady and even; speed comes later.` });
    case 'lesson':
      return runLesson(stage, lessonById(step.lesson.id) ? { ...step.lesson } : step.lesson, { compact: true }).then((a) => ({ accuracy: a }));
    case 'changes':
      stage.append(head, card);
      return run(card, { type: 'changes', chords: step.chords, bpm: step.song.bpm ? Math.min(70, step.song.bpm) : 60, bars: 8, prompt: 'One chord per bar on beat 1, and let it ring. Once that feels easy, sing or hum the melody over it.' });
    case 'ear':
      stage.append(head, card);
      return run(card, { type: 'ear', length: 3 });
    case 'review': {
      stage.append(head, card);
      const weak = game.weakSpots(2);
      if (weak.length) {
        let tot = 0;
        for (const w of weak) {
          card.innerHTML = '';
          card.appendChild(h('div.eyebrow', `Weak spot: ${w.key.replace('>', ' → ')} (${Math.round(w.rate * 100)}% missed)`));
          const r = w.kind === 'chord' ? await run(card, { type: 'chord', chord: w.key, prompt: `This one trips you up. Play ${w.key}, slowly and cleanly.` }) : await run(card, { type: 'changes', chords: w.key.split('>'), bpm: 56, bars: 6, prompt: `Drill the change ${w.key.replace('>', ' → ')}: look at the next chord before you move.` });
          tot += r.accuracy;
        }
        card.innerHTML = '';
        if (step.due.length) tot += (await reviewItems(card, step.due)).accuracy;
        return { accuracy: tot / (weak.length + (step.due.length ? 1 : 0)) };
      }
      if (!step.due.length) return run(card, { type: 'ear', length: 4, prompt: 'Nothing due today. Bonus: a 4-note phrase by ear.' });
      return reviewItems(card, step.due);
    }
    default: {
      // ukulele and voice steps live in their own modules
      const mod = step.kind.startsWith('uke') ? await import('./uke.js') : await import('./voice.js');
      stage.append(head, card);
      return mod.sessionStep(card, step);
    }
  }
}

async function reviewItems(card, due) {
  let total = 0;
  for (const d of due) {
    clear(card);
    card.appendChild(h('div.eyebrow', `Review: ${d.label}`));
    let r;
    if (d.id.startsWith('chord:')) r = await run(card, { type: 'chord', chord: d.id.slice(6), prompt: `From memory: play ${d.id.slice(6)}.` });
    else {
      const l = lessonById(d.id.slice(7));
      const st = l?.steps.find((s) => s.type !== 'hear');
      r = st ? await run(card, st) : { accuracy: 1 };
    }
    store.gradeReview(d.id, r.accuracy >= 0.75 && !r.skipped);
    total += r.accuracy;
  }
  return { accuracy: total / due.length };
}
