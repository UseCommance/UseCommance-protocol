// Motion: damped-spring reveal, parallax, progress, spotlight, count-up. Reduced motion → instant.
import { reduced as _r, MOTION } from './motion.js';
export const reduced = _r;

/** Damped harmonic oscillator, semi-implicit Euler at fixed 1/120s steps. */
function spring(from, to, { k = MOTION.k, c = MOTION.c, m = 1 } = {}, onStep, onDone) {
  let x = from, v = 0, last = performance.now(), acc = 0;
  const dt = 1 / 120;
  (function frame(now) {
    acc += Math.min(0.05, (now - last) / 1000); last = now;
    while (acc >= dt) { v += ((-k * (x - to) - c * v) / m) * dt; x += v * dt; acc -= dt; }
    onStep(x);
    if (Math.abs(x - to) < 0.02 && Math.abs(v) < 0.02) { onStep(to); onDone && onDone(); return; }
    requestAnimationFrame(frame);
  })(last);
}

export function initReveal() {
  const els = [...document.querySelectorAll('[data-reveal]')];
  if (reduced || !('IntersectionObserver' in window)) { document.documentElement.classList.add('static'); return; }
  let batch = 0, timer = null;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const el = e.target, delay = batch++ * MOTION.stagger;
      setTimeout(() => spring(28, 0, {}, (y) => { el.style.transform = `translateY(${y}px)`; el.style.opacity = String(Math.max(0, Math.min(1, 1 - y / 28))); }, () => { el.style.transform = ''; el.style.opacity = '1'; }), delay);
    }
    clearTimeout(timer); timer = setTimeout(() => { batch = 0; }, 160);
  }, { threshold: 0.08 });
  els.forEach((el) => { el.style.opacity = '0'; io.observe(el); });
}

export function initProgress() {
  const bar = document.getElementById('progress');
  let raf = 0;
  const upd = () => { raf = 0; const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true });
  addEventListener('resize', upd); upd();
}

export function initParallax() {
  if (reduced) return;
  const hero = document.querySelector('.hero'); if (!hero) return;
  const layers = [...hero.querySelectorAll('[data-depth]')];
  let px = 0, py = 0, tx = 0, ty = 0, sy = 0, tsy = 0, on = false;
  hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5; kick(); });
  hero.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });
  addEventListener('scroll', () => { tsy = Math.min(1, scrollY / Math.max(1, hero.offsetHeight)); kick(); }, { passive: true });
  function kick() { if (!on) { on = true; requestAnimationFrame(tick); } }
  function tick() {
    px += (tx - px) * 0.08; py += (ty - py) * 0.08; sy += (tsy - sy) * 0.1;
    for (const l of layers) { const d = +l.dataset.depth; l.style.transform = `translate3d(${(px * d * 40).toFixed(2)}px,${(py * d * 30 + sy * d * 60).toFixed(2)}px,0)`; }
    if (Math.abs(tx - px) + Math.abs(ty - py) + Math.abs(tsy - sy) > 0.001) requestAnimationFrame(tick); else on = false;
  }
}

export function initSpotlight() {
  document.addEventListener('pointermove', (e) => {
    const t = e.target.closest && e.target.closest('.spot'); if (!t) return;
    const r = t.getBoundingClientRect(); t.style.setProperty('--mx', e.clientX - r.left + 'px'); t.style.setProperty('--my', e.clientY - r.top + 'px');
  }, { passive: true });
}

/** Animate an element's number from its last value to a new one; flash on change. */
export function countTo(el, to, fmt) {
  const from = el._v;
  el._v = to;
  if (to === null || to === undefined) { el.textContent = fmt(null); return; }
  if (from === undefined || from === null || from === to || reduced) { el.textContent = fmt(to); if (from !== undefined && from !== null && from !== to) flash(el, to > from); return; }
  flash(el, to > from);
  const t0 = performance.now(), D = 700;
  (function f(now) { const p = Math.min(1, (now - t0) / D), e = 1 - (1 - p) ** 3; el.textContent = fmt(from + (to - from) * e); if (p < 1 && el._v === to) requestAnimationFrame(f); else el.textContent = fmt(el._v); })(t0);
}
export function flash(el, up) {
  const host = el.closest('.row') || el; const cls = up ? 'flash-up' : 'flash-dn';
  el.classList.remove('flash-up', 'flash-dn'); void el.offsetWidth; el.classList.add(cls);
}
