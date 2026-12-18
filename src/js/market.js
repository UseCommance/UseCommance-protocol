import { REGISTER } from './register.js';
import { pickPair, dedupe, isCa } from './gates.js';
import { num } from './format.js';

const TIMEOUT = 12000;
async function getJSON(url) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const row = (pair, address, icon) => ({
  address,
  symbol: pair?.baseToken?.symbol || '?',
  name: pair?.baseToken?.name || '',
  logo: pair?.info?.imageUrl || icon || null,
  price: num(pair?.priceUsd),
  change: num(pair?.priceChange?.h24),
  volume: num(pair?.volume?.h24),
  liquidity: num(pair?.liquidity?.usd),
  pair: pair?.pairAddress || null,
});

/** Trending: boosts → solana only → top N by totalAmount → per-token pairs. Reads the market record only. */
export async function fetchTrending() {
  const M = REGISTER.market;
  const boosts = await getJSON(M.boosts);
  if (!Array.isArray(boosts)) throw new Error('Unexpected feed shape');
  const seen = new Set();
  const top = boosts.filter((b) => b && b.chainId === 'solana' && b.tokenAddress && !seen.has(b.tokenAddress) && seen.add(b.tokenAddress))
    .sort((a, b) => (+b.totalAmount || 0) - (+a.totalAmount || 0)).slice(0, M.take);
  const out = await Promise.allSettled(top.map((b) => getJSON(M.tokens + b.tokenAddress).then((pairs) => row(pickPair(pairs), b.tokenAddress, b.icon))));
  const rows = out.map((o, i) => (o.status === 'fulfilled' ? o.value : { ...row(null, top[i].tokenAddress, top[i].icon), failed: true }));
  if (rows.length && rows.every((r) => r.failed)) throw new Error('Token detail requests failed');
  return rows;
}

/** Own token: DexScreener and pump.fun in parallel; neither blocks the other. */
export async function fetchOwn(ca) {
  if (!isCa(ca)) return null;
  const M = REGISTER.market;
  const [dex, pump] = await Promise.allSettled([getJSON(M.ownDex + ca), getJSON(M.ownPump + ca)]);
  const pair = dex.status === 'fulfilled' ? pickPair(dex.value?.pairs) : null;
  const pumpImg = pump.status === 'fulfilled' ? pump.value?.image_uri || null : null;
  if (!pair && !pumpImg) throw new Error('Own token not found');
  const r = row(pair, ca, null);
  return { ...r, pumpImg, dexImg: pair?.info?.imageUrl || null, symbol: pair?.baseToken?.symbol || (pump.status === 'fulfilled' && pump.value?.symbol) || 'COMMANCE', name: pair?.baseToken?.name || (pump.status === 'fulfilled' && pump.value?.name) || 'Commance' };
}

/** Independent poller with exponential backoff, last-good retention, hidden-tab pause. */
export function poller(job, { everyMs, onOk, onFail }) {
  let timer = null, fails = 0, running = false, dead = false;
  const clear = () => { clearTimeout(timer); timer = null; };
  const plan = (ms) => { clear(); if (dead || document.hidden) return; timer = setTimeout(run, ms); };
  async function run() {
    if (running || dead) return; running = true; clear();
    try { const v = await job(); fails = 0; onOk(v); plan(everyMs); }
    catch (e) { fails++; onFail(e, fails); plan(Math.min(everyMs, 2000 * 2 ** (fails - 1))); }
    finally { running = false; }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); else run(); });
  return { start: run, stop() { dead = true; clear(); }, now: run };
}
export { dedupe };
