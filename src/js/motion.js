// Motion constants. Values live in tokens.css; this file only reads them.
const cs = getComputedStyle(document.documentElement);
const n = (name, fb) => { const v = parseFloat(cs.getPropertyValue(name)); return Number.isFinite(v) ? v : fb; };
export const MOTION = {
  k: n('--spring-k', 170),
  c: n('--spring-c', 22),
  stagger: n('--stagger', 70),
};
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
export const cssColor = (name) => cs.getPropertyValue(name).trim();
