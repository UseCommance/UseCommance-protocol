const DASH = '—';
export const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(+v) ? null : +v);
export function fmtPrice(v) {
  v = num(v); if (v === null) return DASH;
  if (v >= 1000) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (v >= 1) return '$' + v.toFixed(2);
  if (v === 0) return '$0';
  if (v >= 0.01) return '$' + v.toFixed(4);
  const s = v.toPrecision(3); return '$' + (s.includes('e') ? v.toFixed(10).replace(/0+$/, '') : s);
}
export function fmtUsd(v) {
  v = num(v); if (v === null) return DASH;
  const a = Math.abs(v);
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
  return '$' + v.toFixed(0);
}
export function fmtPct(v) { v = num(v); if (v === null) return DASH; return (v > 0 ? '+' : '') + v.toFixed(2) + '%'; }
export const dir = (v) => { v = num(v); return v === null || v === 0 ? 'flat' : v > 0 ? 'up' : 'dn'; };
