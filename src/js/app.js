import { REGISTER } from './register.js';
import { caView, socialView, ownMode, logoChain, dedupe, checkAddress } from './gates.js';
import { fmtPrice, fmtUsd, fmtPct, dir } from './format.js';
import { fetchTrending, fetchOwn, poller } from './market.js';
import { initReveal, initProgress, initParallax, initSpotlight, countTo, reduced } from './fx.js';
import * as FX from './effects.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRAND_TILE = './assets/logo-tile.png';

/* ---------- top bar: contract slot + socials ---------- */
const X_PATH = 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z';
const GH_PATH = 'M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z';
const svg = (vb, d) => `<svg viewBox="${vb}" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = el('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove(); return ok;
  }
}
function renderBar() {
  const v = caView(REGISTER.ca);
  document.querySelectorAll('[data-ca]').forEach((ca) => {
    ca.setAttribute('aria-disabled', String(v.inert)); ca.dataset.state = v.mode;
    $('.ca-v', ca).textContent = v.text; $('.ca-s', ca).textContent = v.inert ? '' : 'Copy';
    ca.setAttribute('aria-label', v.inert ? 'Contract address not stated yet' : 'Contract address ' + v.text + '. Click to copy.');
    ca.tabIndex = v.inert ? -1 : 0;
    ca.onclick = async () => {
      if (v.inert) return;
      const ok = await copyText(v.copy);
      const s = $('.ca-s', ca); s.textContent = ok ? 'Copied' : 'Press Ctrl+C'; ca.classList.toggle('ok', ok);
      $('#live').textContent = ok ? 'Contract address copied' : 'Copy failed';
      clearTimeout(ca._t); ca._t = setTimeout(() => { s.textContent = 'Copy'; ca.classList.remove('ok'); }, 1800);
    };
  });
  const cta = $('#cta-copy');
  cta.setAttribute('aria-disabled', String(v.inert)); cta.textContent = v.inert ? 'Awaiting contract address' : 'Copy contract address'; cta.tabIndex = v.inert ? -1 : 0;
  cta.onclick = async () => { if (v.inert) return; const ok = await copyText(v.copy); cta.textContent = ok ? 'Copied' : 'Press Ctrl+C'; cta.classList.toggle('done', ok); clearTimeout(cta._t); cta._t = setTimeout(() => { cta.textContent = 'Copy contract address'; cta.classList.remove('done'); }, 1800); };
  const soc = $('#soc'); soc.innerHTML = '';
  for (const [kind, label, vb, d] of [['x', 'X', '0 0 24 24', X_PATH], ['github', 'GitHub', '0 0 16 16', GH_PATH]]) {
    const s = socialView(REGISTER[kind], kind);
    const n = s.inert ? el('span', 'inert') : el('a');
    n.innerHTML = svg(vb, d);
    if (s.inert) { n.setAttribute('role', 'img'); n.setAttribute('aria-label', label + ' not stated yet'); n.setAttribute('aria-disabled', 'true'); }
    else { n.href = s.href; n.target = '_blank'; n.rel = 'noopener noreferrer'; n.setAttribute('aria-label', label + (s.handle ? ' ' + s.handle : '')); }
    soc.appendChild(n);
  }
  const cards = $('#soc-cards'); cards.innerHTML = '';
  for (const [kind, label, noun] of [['x', 'X', 'account'], ['github', 'GitHub', 'repository']]) {
    const s = socialView(REGISTER[kind], kind);
    if (s.inert) { const d = el('div', 'scard', `<b>${label}</b><span>Not announced yet</span><p>No ${noun} has been named, so its icon stays inert. It turns into a link once an address is stated.</p>`); cards.appendChild(d); }
    else { const a = el('a', 'scard', `<b>${label}</b><span>${esc(s.handle || 'Open')}</span><p>Opens the official ${noun} in a new tab.</p>`); a.href = s.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; cards.appendChild(a); }
  }
  const bar = $('.bar'); const setH = () => document.documentElement.style.setProperty('--bar-h', bar.offsetHeight + 3 + 'px');
  new ResizeObserver(setH).observe(bar); setH();
  $('#nfo-ca').textContent = v.inert ? 'not stated yet' : v.text;
}

/* ---------- tiles ---------- */
function tile(cands, letter, cls = '') {
  const t = el('span', 'tile ' + cls); let i = 0;
  const show = () => {
    const c = cands[i];
    if (!c || c.kind === 'letter') { t.textContent = (letter || '?').slice(0, 1).toUpperCase(); return; }
    const img = new Image(); img.alt = ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
    img.onerror = () => { i++; img.remove(); show(); };
    img.src = c.src; t.textContent = ''; t.appendChild(img);
  };
  show(); return t;
}

/* ---------- board ---------- */
const S = { trending: null, own: null, ownErr: false, trErr: false, ownBusy: false };
const rowsHost = $('#rows'), ownHost = $('#own');
const cells = (r) => `<span class="n"></span><span class="tok"></span><span class="r c-p pv"></span><span class="r c-c"></span><span class="r c-v"></span><span class="r c-l"></span>`;

function fillRow(r, d, rank, first) {
  const set = (sel, val, fmt) => { const n = $(sel, r); countTo(n, val, fmt); };
  $('.n', r).textContent = String(rank);
  set('.c-p', d.price, fmtPrice);
  const c = $('.c-c', r); countTo(c, d.change, fmtPct); c.className = 'r c-c ' + (dir(d.change) === 'up' ? 'up' : dir(d.change) === 'dn' ? 'dn' : '');
  set('.c-v', d.volume, fmtUsd); set('.c-l', d.liquidity, fmtUsd);
}
function skeletonRow() {
  const r = el('div', 'row spot', cells()); r.setAttribute('role', 'row');
  $('.n', r).innerHTML = '<span class="sk-b" style="width:14px"></span>';
  $('.tok', r).innerHTML = '<span class="sk-b t"></span><span class="nm" style="flex:1"><span class="sk-b" style="width:60%;margin:0"></span></span>';
  r.querySelectorAll('.r').forEach((c) => { c.innerHTML = '<span class="sk-b"></span>'; });
  return r;
}
function tokenCell(d) {
  const w = $('.tok', d.row);
  w.textContent = '';
  w.appendChild(tile(logoChain({ pump: d.pumpImg, dex: d.logo || d.dexImg, brand: null }), d.symbol));
  const nm = el('span', 'nm'); nm.append(el('span', 'sym', esc(d.symbol)), el('span', 'full', esc(d.name))); w.appendChild(nm);
}

function renderOwn() {
  const mode = ownMode(REGISTER.ca);
  const ex = $('#own-row');
  if (ex && mode === 'live' && S.own && ex.dataset.mode === 'live' && ex.dataset.addr === S.own.address) { fillRow(ex, S.own, 1); return; }
  ownHost.textContent = '';
  const r = el('a', 'row own in spot', cells()); r.setAttribute('role', 'row'); r.id = 'own-row'; r.dataset.mode = mode;
  $('.n', r).textContent = '1';
  const w = $('.tok', r);
  if (mode === 'placeholder') {
    r.removeAttribute('href'); r.classList.add('hold'); r.setAttribute('aria-disabled', 'true');
    w.appendChild(tile([{ kind: 'brand', src: BRAND_TILE }, { kind: 'letter' }], 'C', 'brand'));
    const nm = el('span', 'nm'); nm.append(el('span', 'sym', 'COMMANCE'), el('span', 'full', 'Awaiting contract address')); w.appendChild(nm);
    r.querySelectorAll('.r').forEach((c) => { c.textContent = '· · · · ·'; c.classList.add('pv'); });
  } else if (S.own) {
    const d = S.own; r.dataset.addr = d.address;
    r.href = REGISTER.market.pairPage + (d.pair || REGISTER.ca.value); r.target = '_blank'; r.rel = 'noopener noreferrer';
    // logo order: pump.fun -> dexscreener -> brand -> letter
    w.appendChild(tile(logoChain({ pump: d.pumpImg, dex: d.dexImg, brand: BRAND_TILE }), d.symbol));
    const nm = el('span', 'nm'); nm.append(el('span', 'sym', esc(d.symbol)), el('span', 'full', esc(d.name))); w.appendChild(nm);
    fillRow(r, d, 1);
  } else {
    r.removeAttribute('href'); r.classList.add('hold');
    w.appendChild(tile([{ kind: 'brand', src: BRAND_TILE }, { kind: 'letter' }], 'C', 'brand'));
    const nm = el('span', 'nm'); nm.append(el('span', 'sym', 'COMMANCE'), el('span', 'full', S.ownErr ? 'Own token feed unavailable' : 'Loading')); w.appendChild(nm);
    r.querySelectorAll('.r').forEach((c) => { c.innerHTML = S.ownErr ? '—' : '<span class="sk-b"></span>'; });
  }
  ownHost.appendChild(r);
}

let lastKeys = '';
function renderTrending() {
  const rows = S.trending;
  if (!rows) return;
  const list = dedupe(rows, REGISTER.ca.state === 'stated' ? REGISTER.ca.value : null);
  const keys = list.map((d) => d.address).join();
  const rebuild = keys !== lastKeys;
  if (rebuild) {
    rowsHost.textContent = '';
    list.forEach((d, i) => {
      const r = el('a', 'row spot in', cells()); r.style.setProperty('--i', i); r.setAttribute('role', 'row');
      r.href = REGISTER.market.pairPage + (d.pair || d.address); r.target = '_blank'; r.rel = 'noopener noreferrer'; r.dataset.addr = d.address;
      d.row = r; tokenCell(d); rowsHost.appendChild(r);
    });
    lastKeys = keys;
  }
  list.forEach((d, i) => { const r = rowsHost.children[i]; if (!r) return; d.row = r; fillRow(r, d, i + 2); });
  renderMap(list); renderTicker(list); renderStats(list); renderStatus(list.length);
}
function showSkeleton() { rowsHost.textContent = ''; for (let i = 0; i < REGISTER.market.take; i++) { const r = skeletonRow(); rowsHost.appendChild(r); } }

/* ---------- ticker ---------- */
function renderStats(list) {
  const ok = list.filter((d) => d.price !== null);
  const sum = (k) => list.reduce((a, d) => a + (d[k] || 0), 0);
  countTo($('#st-vol'), sum('volume'), fmtUsd); countTo($('#st-liq'), sum('liquidity'), fmtUsd);
  $('#st-up').textContent = ok.filter((d) => dir(d.change) === 'up').length; $('#st-dn').textContent = ok.filter((d) => dir(d.change) === 'dn').length;
  const top = [...ok].filter((d) => d.change !== null).sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
  $('#st-top').innerHTML = top ? `${esc(top.symbol)} <span class="${dir(top.change) === 'up' ? 'up' : 'dn'}">${fmtPct(top.change)}</span>` : '—';
}
function renderTicker(list) {
  const items = [...(S.own && ownMode(REGISTER.ca) === 'live' ? [S.own] : []), ...list];
  const track = $('#track'); track.textContent = '';
  const html = items.map((d) => `<span class="tk">${esc(d.symbol)} <i>${fmtPrice(d.price)}</i> <span class="${dir(d.change) === 'up' ? 'up' : dir(d.change) === 'dn' ? 'dn' : ''}">${fmtPct(d.change)}</span></span>`).join('');
  track.innerHTML = html + html; track.setAttribute('aria-hidden', 'true');
  if (reduced) track.style.animation = 'none';
}
function skeletonTicker() { $('#track').innerHTML = Array.from({ length: 12 }, () => '<span class="tk sk"><span class="sk-b" style="width:120px"></span></span>').join(''); }

/* ---------- momentum map ---------- */
let sel = null; const DETAIL_IDLE = 'Select any tile to read figures.'; const prevDir = new Map();
function renderMap(list) {
  const ul = $('#cells'); const prev = new Set([...ul.querySelectorAll('[data-a]')].map((b) => b.dataset.a));
  ul.textContent = '';
  list.forEach((d) => {
    const li = el('li'); const b = el('button', 'cell s-' + dir(d.change)); b.type = 'button'; b.dataset.a = d.address;
    b.setAttribute('aria-label', d.symbol + ' ' + fmtPct(d.change));
    b.appendChild(tile(logoChain({ dex: d.logo }), d.symbol)); const t = b.firstChild; t.style.cssText = 'border:0;border-radius:0;background:transparent;width:100%;height:100%;color:inherit';
    if (!reduced && prev.size && (!prev.has(d.address) || (prevDir.has(d.address) && prevDir.get(d.address) !== dir(d.change)))) b.classList.add('pop');
    prevDir.set(d.address, dir(d.change));
    b.onclick = () => { sel = sel === d.address ? null : d.address; if (sel) showDetail(d); else $('#detail').textContent = DETAIL_IDLE; ul.querySelectorAll('.cell').forEach((c) => c.classList.toggle('sel', sel === c.dataset.a)); };
    b.onmouseenter = (e) => showHint(e, d); b.onmouseleave = hideHint; b.onfocus = (e) => showHint(e, d); b.onblur = hideHint;
    li.appendChild(b); ul.appendChild(li);
    if (sel === d.address) { b.classList.add('sel'); showDetail(d); }
  });
  $('#c-up').textContent = list.filter((d) => dir(d.change) === 'up').length;
  $('#c-dn').textContent = list.filter((d) => dir(d.change) === 'dn').length;
  $('#c-flat').textContent = list.filter((d) => dir(d.change) === 'flat').length;
}
function showDetail(d) { $('#detail').innerHTML = `<span class="dname">${esc(d.symbol)}</span> · ${esc(d.name)}<br>${fmtPrice(d.price)} · 24h ${fmtPct(d.change)} · vol ${fmtUsd(d.volume)} · liq ${fmtUsd(d.liquidity)}`; }
const hint = $('#hint');
function showHint(e, d) {
  hint.replaceChildren(el('span', 'hstate', esc(fmtPct(d.change))), el('span', 'hname', esc(d.symbol)), el('span', '', esc(fmtPrice(d.price))));
  hint.hidden = false;
  const r = e.currentTarget.getBoundingClientRect(), w = hint.offsetWidth, h = hint.offsetHeight, vw = document.documentElement.clientWidth;
  const left = Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2)), top = r.top - h - 10 >= 8 ? r.top - h - 10 : r.bottom + 10;
  hint.style.left = left + 'px'; hint.style.top = top + 'px';
}
function hideHint() { hint.hidden = true; }
addEventListener('scroll', hideHint, { passive: true });

/* ---------- status ---------- */
let polled = false;
function renderStatus(n) {
  const big = $('#n-done'); countTo(big, n, (v) => String(Math.round(v ?? 0)));
  $('#n-all').textContent = String(REGISTER.market.take);
  const dot = $('#live-dot'), pill = $('#live-label');
  if (S.trErr && S.trending) { $('#phase-title').textContent = 'Showing previous good numbers'; $('#phase-text').textContent = 'The feed did not answer. Retrying with a longer pause each time.'; dot.classList.add('off'); pill.textContent = 'offline'; }
  else if (S.trErr) { $('#phase-title').textContent = 'The feed is unreachable'; $('#phase-text').textContent = 'No numbers yet. Retrying with a longer pause each time.'; dot.classList.add('off'); pill.textContent = 'offline'; }
  else if (S.trending) { $('#phase-title').textContent = 'The board is live'; $('#phase-text').textContent = 'Prices, volume and liquidity refresh on their own while this tab stays open.'; dot.classList.remove('off'); pill.textContent = 'live'; }
  else { $('#phase-title').textContent = 'Reaching the feed'; $('#phase-text').textContent = 'Numbers arrive shortly.'; }
}
let meterT = 0, meterTimer = null;
function cycleMeter() {
  const f = $('#meter-fill'); meterT = performance.now(); clearInterval(meterTimer);
  const step = () => { f.style.width = Math.min(100, ((performance.now() - meterT) / REGISTER.market.pollMs) * 100).toFixed(2) + '%'; };
  f.style.transition = 'none'; f.style.width = '0'; void f.offsetWidth; f.style.transition = '';
  if (reduced) { f.style.width = '100%'; return; }
  meterTimer = setInterval(() => { if (!document.hidden) step(); }, 1000);
}

/* ---------- address checker ---------- */
function initChecker() {
  const form = $('#chk'), out = $('#verdict');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const r = checkAddress($('#chk-in').value, REGISTER);
    out.className = 'verdict ' + (r.verdict === 'match' ? 'good' : r.verdict === 'no-match' ? 'bad' : '');
    out.innerHTML = `<b>${{ match: 'Match', 'no-match': 'No match', 'no-registry': 'Nothing to match yet', shape: 'Not an address', empty: 'Empty' }[r.verdict]}.</b> ${esc(r.message)}`;
  });
}

/* ---------- boot ---------- */
function boot() {
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--c-bg').trim();
  renderBar(); renderOwn(); showSkeleton(); skeletonTicker();
  document.documentElement.dataset.motion = reduced ? 'off' : 'on';
  FX.initIntro(); FX.initBands(); FX.initTitles(); FX.initVisibility(); FX.initField(); FX.initCursorGlow(); FX.initTilt(); FX.initMagnetic(); FX.initScrollFx(); FX.initFaq();
  initChecker(); initReveal(); initProgress(); initParallax(); initSpotlight();

  const M = REGISTER.market;
  if (M.state === 'stated') {
    poller(fetchTrending, {
      everyMs: M.pollMs,
      onOk: (rows) => { S.trending = rows; S.trErr = false; $('#err').textContent = ''; renderTrending(); cycleMeter(); },
      onFail: (e) => { S.trErr = true; if (!S.trending) { rowsHost.textContent = ''; for (let i = 0; i < 3; i++) { const r = skeletonRow(); r.querySelectorAll('.r').forEach((c) => (c.textContent = '—')); rowsHost.appendChild(r); } $('#err').textContent = 'Market feed error: ' + e.message; } else $('#err').textContent = 'Market feed error: ' + e.message + '. Showing previous good numbers.'; renderStatus(S.trending ? S.trending.length : 0); },
    }).start();
  }
  if (ownMode(REGISTER.ca) === 'live') {
    poller(() => fetchOwn(REGISTER.ca.value), {
      everyMs: M.pollMs,
      onOk: (d) => { S.own = d; S.ownErr = false; renderOwn(); if (S.trending) renderTicker(dedupe(S.trending, REGISTER.ca.value)); },
      onFail: () => { S.ownErr = true; if (!S.own) renderOwn(); },
    }).start();
  }
}
boot();
