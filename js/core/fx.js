// Celebrations: confetti, floating "+XP" and combo popups, little reward sounds.
import { audioCtx } from './audio.js';

let cv = null,
  g = null,
  parts = [],
  raf = null;
const COLORS = ['#F0A83C', '#5CC2B5', '#F2EEE6', '#FFC56B', '#8FD9CF'];

function ensure() {
  if (cv) return;
  cv = document.createElement('canvas');
  cv.className = 'fx-canvas';
  document.body.appendChild(cv);
  g = cv.getContext('2d');
  const size = () => ((cv.width = innerWidth), (cv.height = innerHeight));
  size();
  addEventListener('resize', size);
}
function loop() {
  g.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.25;
    p.vx *= 0.99;
    p.rot += p.vr;
    p.life -= 1;
    g.save();
    g.globalAlpha = Math.min(1, p.life / 30);
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.fillStyle = p.c;
    g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    g.restore();
  }
  raf = parts.length ? requestAnimationFrame(loop) : null;
  if (!parts.length) g.clearRect(0, 0, cv.width, cv.height);
}
/** Confetti burst from a point (defaults to the top centre). */
export function confetti(n = 90, x = innerWidth / 2, y = innerHeight / 3) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  ensure();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      v = 4 + Math.random() * 8;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, s: 6 + Math.random() * 6, c: COLORS[i % COLORS.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, life: 70 + Math.random() * 40 });
  }
  if (!raf) loop();
}

/** Floating text that rises and fades, e.g. "+20 XP" or "Combo x8". */
export function pop(text, { x = innerWidth / 2, y = innerHeight * 0.35, cls = '' } = {}) {
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.textContent = text;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('go'));
  setTimeout(() => el.remove(), 1300);
}

/** Tiny reward / error sounds. */
export function sfx(kind = 'good') {
  try {
    const ac = audioCtx();
    const t = ac.currentTime;
    const notes = { good: [880, 1320], great: [660, 880, 1320, 1760], bad: [220, 180], miss: [130, 98], level: [523, 659, 784, 1047, 1319] }[kind] || [880];
    notes.forEach((f, i) => {
      const o = ac.createOscillator(),
        gn = ac.createGain();
      o.type = kind === 'bad' ? 'sawtooth' : 'triangle';
      o.frequency.value = f;
      gn.gain.setValueAtTime(0.0001, t + i * 0.07);
      gn.gain.exponentialRampToValueAtTime(kind === 'bad' ? 0.05 : 0.12, t + i * 0.07 + 0.01);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.25);
      o.connect(gn).connect(ac.destination);
      o.start(t + i * 0.07);
      o.stop(t + i * 0.07 + 0.3);
    });
  } catch {}
}
