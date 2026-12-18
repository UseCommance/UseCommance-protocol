// Pure gate logic (no DOM). Every gate has two live branches: stated and absent.
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM = /^0x[0-9a-fA-F]{40}$/;
const SHAPE_G = /0x[0-9a-fA-F]{40}|[1-9A-HJ-NP-Za-km-z]{32,44}/g;

export const isCa = (v) => typeof v === 'string' && B58.test(v);
const httpsUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x : null; } catch { return null; } };

/** GATE 1 — contract slot */
export function caView(rec) {
  if (rec && rec.state === 'stated' && isCa(rec.value)) return { mode: 'stated', text: rec.value, copy: rec.value, inert: false };
  return { mode: 'inert', text: 'Contract address not stated yet', copy: null, inert: true };
}

/** GATE 2/3 — social links. Store URL, derive handle. No href unless stated + host matches. */
const HOSTS = { x: ['x.com', 'twitter.com', 'www.x.com', 'www.twitter.com'], github: ['github.com', 'www.github.com'] };
export function socialView(rec, kind) {
  const u = rec && rec.state === 'stated' ? httpsUrl(rec.url) : null;
  if (!u || !HOSTS[kind].includes(u.hostname.toLowerCase())) return { href: null, handle: null, inert: true };
  const seg = u.pathname.split('/').filter(Boolean)[0] || null;
  return { href: u.href, handle: seg, inert: false };
}

/** GATE 4 — own-token row. */
export function ownMode(caRec) { return caView(caRec).inert ? 'placeholder' : 'live'; }
export function pickPair(pairs) {
  if (!Array.isArray(pairs) || !pairs.length) return null;
  return [...pairs].sort((a, b) => (+(b?.volume?.h24) || 0) - (+(a?.volume?.h24) || 0))[0];
}
/** Logo order: pump.fun → DexScreener → brand → letter tile. Returns ordered candidate list. */
export function logoChain({ pump, dex, brand }) {
  return [pump && { kind: 'pump', src: pump }, dex && { kind: 'dex', src: dex }, brand && { kind: 'brand', src: brand }, { kind: 'letter' }].filter(Boolean);
}
export function dedupe(rows, ca) { return ca ? rows.filter((r) => r.address !== ca) : rows; }

/** GATE 5 — address scanner. Never blanket-rejects 0x hex: every address-shaped string is matched against the stated registry. */
export function registryAddresses(reg) {
  const out = [];
  for (const k of Object.keys(reg)) { const r = reg[k]; if (r && r.state === 'stated' && typeof r.value === 'string' && (isCa(r.value) || EVM.test(r.value))) out.push(r.value); }
  return out;
}
export function shapeOf(s) { return EVM.test(s) ? 'evm' : B58.test(s) ? 'solana' : 'none'; }
export function scanText(text, reg) {
  const stated = registryAddresses(reg);
  const found = (String(text).match(SHAPE_G) || []).map((s) => ({ value: s, shape: shapeOf(s) })).filter((f) => f.shape !== 'none');
  return found.map((f) => ({ ...f, match: stated.some((a) => a.toLowerCase() === f.value.toLowerCase() && (f.shape === 'evm' || a === f.value)) }));
}
export function checkAddress(input, reg) {
  const t = String(input || '').trim();
  if (!t) return { verdict: 'empty', message: 'Paste an address to compare it with the register.' };
  const hits = scanText(t, reg);
  if (!hits.length) return { verdict: 'shape', message: 'That is not shaped like a Solana or EVM address.' };
  const stated = registryAddresses(reg);
  if (!stated.length) return { verdict: 'no-registry', shape: hits[0].shape, message: 'No contract address is stated yet, so there is nothing to match against. Treat any address presented as ours as unconfirmed.' };
  if (hits.every((h) => h.match)) return { verdict: 'match', shape: hits[0].shape, message: 'Match. This is the stated Commance contract address.' };
  return { verdict: 'no-match', shape: hits[0].shape, message: hits[0].shape === 'evm' ? 'EVM-shaped and not in the register. Commance is on Solana; this is not ours.' : 'Not in the register. This is not the stated Commance contract address.' };
}
