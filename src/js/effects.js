// Depth effects. Every effect is skipped under reduced motion; pointer-only effects skip on touch.
import { reduced, finePointer, cssColor, MOTION } from './motion.js';

const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* wrap every word of an element's text in spans, keeping inline elements such as <em> */
function splitWords(root, outer, inner, counter = { i: 0 }) {
  for (const node of [...root.childNodes]) {
    if (node.nodeType === 3) {
      const frag = document.createDocumentFragment();
      for (const part of node.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { frag.append(' '); continue; }
        const o = document.createElement('span'); o.className = outer;
        if (inner) { const w = document.createElement('span'); w.className = inner; w.style.setProperty('--i', counter.i++); w.textContent = part; o.appendChild(w); }
        else { o.style.setProperty('--i', counter.i++); o.textContent = part; }
        frag.append(o);
      }
      node.replaceWith(frag);
    } else if (node.nodeType === 1) splitWords(node, outer, inner, counter);
  }
}

/* intro: logo scales in, hero words stagger, background settles. Total under 1.6s. */
export function initIntro() {
  const root = document.documentElement;
  const tag = document.querySelector('.hero-tag');
  if (tag) { splitWords(tag, 'sw', null); tag.classList.add('sp'); }
  if (reduced) { root.classList.remove('intro'); return; }
  setTimeout(() => root.classList.remove('intro'), 1550);
}

/* section titles: words slide up one by one when the title enters view */
export function initTitles() {
  const titles = $$('.tt');
  titles.forEach((t) => { splitWords(t, 'w', 'wi'); t.setAttribute('aria-label', t.textContent.trim()); $$('.w', t).forEach((w) => w.setAttribute('aria-hidden', 'true')); });
  if (reduced || !('IntersectionObserver' in window)) { document.documentElement.classList.add('static'); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.4 });
  titles.forEach((t) => io.observe(t));
}

/* mark off-screen hosts so CSS can pause their looping animations */
export function initVisibility() {
  const hosts = $$('[data-vis]');
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.setAttribute('data-vis', e.isIntersecting ? '1' : '0')), { rootMargin: '80px' });
  hosts.forEach((h) => io.observe(h));
}

/* marquee bands: fill two identical halves so translateX(-50%) loops seamlessly */
export function initBands() {
  $$('.bt[data-band]').forEach((b) => {
    const words = b.dataset.band.split('|');
    const half = Array.from({ length: 3 }, () => words.map((w) => `<span>${w}</span>`).join('')).join('');
    b.innerHTML = half + half;
  });
}

/* hero constellation: one rAF loop, particle cap by width, pointer attraction, paused when hidden or off-screen */
export function initField() {
  const canvas = document.getElementById('field'); if (!canvas) return;
  if (reduced) { canvas.remove(); return; }
  const hero = canvas.parentElement, ctx = canvas.getContext('2d');
  const cols = [cssColor('--c-acc'), cssColor('--c-hot'), cssColor('--c-deep')];
  let w = 0, h = 0, dpr = 1, parts = [], raf = 0, inView = true, ptr = null;
  const LINK = 110, PULL = 150;
  const size = () => {
    const r = hero.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
    w = Math.max(1, r.width); h = Math.max(1, r.height); canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = clamp(Math.floor(w / 22), 16, 64);
    while (parts.length < n) parts.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, r: 1 + Math.random() * 1.6, c: cols[parts.length % 3] });
    parts.length = n;
  };
  new ResizeObserver(size).observe(hero); size();
  if (finePointer) {
    hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); ptr = { x: e.clientX - r.left, y: e.clientY - r.top }; });
    hero.addEventListener('pointerleave', () => { ptr = null; });
  }
  function frame() {
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      if (ptr) { const dx = ptr.x - p.x, dy = ptr.y - p.y, d = Math.hypot(dx, dy); if (d < PULL && d > 1) { const f = (1 - d / PULL) * 0.06; p.vx += (dx / d) * f; p.vy += (dy / d) * f; } }
      p.vx *= 0.985; p.vy *= 0.985;
      const sp = Math.hypot(p.vx, p.vy); if (sp < 0.12) { p.vx += (Math.random() - 0.5) * 0.02; p.vy += (Math.random() - 0.5) * 0.02; }
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1;
      p.x = clamp(p.x, 0, w); p.y = clamp(p.y, 0, h);
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i];
      for (let j = i + 1; j < parts.length; j++) {
        const b = parts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < LINK) { ctx.globalAlpha = (1 - d / LINK) * 0.35; ctx.strokeStyle = a.c; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
    }
    ctx.globalAlpha = 0.9;
    for (const p of parts) { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill(); }
    raf = requestAnimationFrame(frame);
  }
  const run = () => { const should = inView && !document.hidden; if (should && !raf) raf = requestAnimationFrame(frame); else if (!should && raf) { cancelAnimationFrame(raf); raf = 0; } };
  new IntersectionObserver((es) => { inView = es[0].isIntersecting; run(); }).observe(hero);
  document.addEventListener('visibilitychange', run); run();
}

/* cursor glow follows the pointer on fine-pointer devices */
export function initCursorGlow() {
  const g = document.getElementById('glow'); if (!g || reduced || !finePointer) return;
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
  const tick = () => { x += (tx - x) * 0.18; y += (ty - y) * 0.18; g.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0; };
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; g.classList.add('on'); if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  document.addEventListener('pointerleave', () => g.classList.remove('on'));
}

/* damped follow helper: eases a value toward a target while active, then stops its own rAF */
function follower(apply) {
  let cur = [0, 0], tgt = [0, 0], raf = 0;
  const tick = () => {
    cur = cur.map((v, i) => v + (tgt[i] - v) * 0.14); apply(cur);
    raf = Math.abs(tgt[0] - cur[0]) + Math.abs(tgt[1] - cur[1]) > 0.002 ? requestAnimationFrame(tick) : 0;
  };
  return (a, b) => { tgt = [a, b]; if (!raf) raf = requestAnimationFrame(tick); };
}

/* 3D tilt on feature cards, damped, with the spotlight following the pointer */
export function initTilt() {
  if (reduced || !finePointer) return;
  $$('[data-tilt]').forEach((el) => {
    const set = follower(([rx, ry]) => { el.style.transform = `perspective(800px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`; });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); set(-((e.clientY - r.top) / r.height - 0.5) * 12, ((e.clientX - r.left) / r.width - 0.5) * 12); });
    el.addEventListener('pointerleave', () => set(0, 0));
  });
}

/* magnetic hover on primary buttons */
export function initMagnetic() {
  if (reduced || !finePointer) return;
  $$('[data-magnetic]').forEach((el) => {
    const set = follower(([x, y]) => { el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`; });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); set(clamp((e.clientX - (r.left + r.width / 2)) * 0.25, -10, 10), clamp((e.clientY - (r.top + r.height / 2)) * 0.35, -8, 8)); });
    el.addEventListener('pointerleave', () => set(0, 0));
  });
}

/* scroll-linked: the trail draws as the steps are read, orbs shift at different speeds */
export function initScrollFx() {
  const steps = document.getElementById('steps'), trail = document.getElementById('trail');
  const items = $$('.step'), pars = $$('[data-par]');
  let raf = 0;
  const upd = () => {
    raf = 0;
    if (steps) {
      const r = steps.getBoundingClientRect();
      const p = reduced ? 1 : clamp((innerHeight * 0.62 - r.top) / Math.max(1, r.height), 0, 1);
      steps.style.setProperty('--p', p.toFixed(4));
      items.forEach((s) => { const sr = s.getBoundingClientRect(); s.classList.toggle('on', reduced || sr.top < innerHeight * 0.62); });
    }
    if (!reduced) for (const el of pars) {
      const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) continue;
      el.style.transform = `translate3d(0,${((r.top + r.height / 2 - innerHeight / 2) * parseFloat(el.dataset.par)).toFixed(1)}px,0)`;
    }
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(upd); };
  addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); upd();
}

/* FAQ: one open at a time; height animates via grid rows in CSS */
export function initFaq() {
  const qs = $$('.q');
  qs.forEach((q) => q.addEventListener('click', () => {
    const open = q.getAttribute('aria-expanded') !== 'true';
    qs.forEach((o) => { o.setAttribute('aria-expanded', 'false'); o.closest('.qa').classList.remove('open'); });
    if (open) { q.setAttribute('aria-expanded', 'true'); q.closest('.qa').classList.add('open'); }
  }));
}
