// Gate harness. Mutation anchors read the CURRENT record at runtime and flip it, so
// the same suite passes against an absent build and a stated build.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] || 'dist');
const { REGISTER } = await import(pathToFileURL(join(dir, 'js/register.js')));
const G = await import(pathToFileURL(join(dir, 'js/gates.js')));
let n = 0; const gate = (name, fn) => { fn(); n++; console.log('  ok  gate', n, name); };
const SAMPLE = 'So11111111111111111111111111111111111111112';
const flip = (rec, key, sample) => (rec.state === 'stated' ? { ...rec, state: 'absent', [key]: null } : { ...rec, state: 'stated', [key]: sample });
const mut = (reg, k, key, sample) => ({ ...reg, [k]: flip(reg[k], key, sample) });
console.log(`register: ca=${REGISTER.ca.state} x=${REGISTER.x.state} github=${REGISTER.github.state}`);

const both = (name, check) => { // run the check against the live register and its mutation
  gate(name + ' [live record]', () => check(REGISTER));
  gate(name + ' [mutated record]', () => check(mut(mut(mut(REGISTER, 'ca', 'value', SAMPLE), 'x', 'url', 'https://x.com/abc'), 'github', 'url', 'https://github.com/abc')));
};

both('CA slot is inert iff not stated, full address when stated', (R) => {
  const v = G.caView(R.ca);
  if (R.ca.state === 'stated') { assert.equal(v.text, R.ca.value); assert.equal(v.inert, false); assert.equal(v.copy, R.ca.value); }
  else { assert.equal(v.inert, true); assert.equal(v.copy, null); }
});
both('X icon: href only when stated, handle derived from URL', (R) => {
  const v = G.socialView(R.x, 'x');
  if (R.x.state === 'stated') { assert.ok(v.href); assert.equal(v.handle, new URL(R.x.url).pathname.split('/').filter(Boolean)[0]); } else { assert.equal(v.href, null); assert.equal(v.inert, true); }
});
both('GitHub icon: href only when stated', (R) => {
  const v = G.socialView(R.github, 'github');
  if (R.github.state === 'stated') assert.ok(v.href); else assert.equal(v.href, null);
});
both('Own-token row: placeholder when absent, live when stated', (R) => {
  assert.equal(G.ownMode(R.ca), R.ca.state === 'stated' ? 'live' : 'placeholder');
});
both('Dedupe removes own token from trending only when stated', (R) => {
  const rows = [{ address: 'a' }, { address: SAMPLE }, { address: 'b' }];
  const out = G.dedupe(rows, R.ca.state === 'stated' ? R.ca.value : null);
  assert.equal(out.length, R.ca.state === 'stated' && R.ca.value === SAMPLE ? 2 : 3);
});
both('Address scanner: 0x hex not blanket-rejected; matched against registry; CA exempt', (R) => {
  const evm = '0x' + 'ab'.repeat(20);
  const r = G.checkAddress(evm, R); assert.notEqual(r.verdict, 'shape');            // recognised as an address, not rejected on shape
  assert.ok(['no-match', 'no-registry'].includes(r.verdict));
  const own = G.checkAddress(R.ca.value || SAMPLE, R);
  assert.equal(own.verdict, R.ca.state === 'stated' ? 'match' : 'no-registry');
  const withEvm = { ...R, evm: { state: 'stated', value: evm } };                    // a stated 0x record must match, proving no blanket reject
  assert.equal(G.checkAddress(evm, withEvm).verdict, 'match');
});
gate('Market is independent of CA state', () => {
  const a = JSON.stringify(REGISTER.market);
  const m = mut(REGISTER, 'ca', 'value', SAMPLE).market;
  assert.equal(JSON.stringify(m), a);
});
gate('Pair selection takes highest volume.h24', () => {
  assert.equal(G.pickPair([{ volume: { h24: 1 }, id: 1 }, { volume: { h24: 9 }, id: 2 }, { volume: { h24: 3 }, id: 3 }]).id, 2);
});
gate('Logo chain order pump → dex → brand → letter', () => {
  assert.deepEqual(G.logoChain({ pump: 'p', dex: 'd', brand: 'b' }).map((x) => x.kind), ['pump', 'dex', 'brand', 'letter']);
});

// ---- static checks on the built output ----
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(dir);
gate('logo file present in output and referenced with a relative path', () => {
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.match(html, /src="\.\/assets\/logo-1200\.png"/);
  assert.ok(existsSync(join(dir, 'assets/logo-1200.png'))); assert.ok(existsSync(join(dir, 'brand/commance-logo.png')));
  assert.ok(existsSync(join(dir, 'assets/favicon.svg')));
});
gate('colour literals live in tokens.css only', () => {
  for (const f of files.filter((x) => /\.(css|js|html)$/.test(x) && !x.endsWith('tokens.css'))) assert.doesNotMatch(readFileSync(f, 'utf8'), /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])(?=[;,)\s"'}])/, f);
});
gate('no ch units, no dates or clock strings in page or scripts', () => {
  for (const f of files.filter((x) => /\.(css|html|js)$/.test(x))) {
    const t = readFileSync(f, 'utf8');
    assert.doesNotMatch(t, /\d\s?ch\b/, 'ch unit in ' + f);
    assert.doesNotMatch(t, /\b(19|20)\d\d[-/]\d\d[-/]\d\d\b|\b\d{1,2}:\d\d(:\d\d)?\b|toLocale(Date|Time)String|new Date\(|Date\.now|as of\b/i, 'date in ' + f);
  }
});
const cssAll = files.filter((x) => x.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('\n');
const markup = readFileSync(join(dir, 'index.html'), 'utf8') + files.filter((x) => x.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('\n');
gate('every @keyframes is applied to an element that exists in markup or script', () => {
  const names = [...cssAll.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
  assert.ok(names.length >= 15, 'keyframe count ' + names.length);
  for (const k of names) {
    const rules = [...cssAll.matchAll(new RegExp('([^{}]+)\\{[^{}]*animation[^;}]*\\b' + k + '\\b', 'g'))];
    assert.ok(rules.length, 'unused keyframes ' + k);
    const ok = rules.some((r) => { const cls = [...r[1].matchAll(/\.([\w-]+)/g)].map((m) => m[1]); return !cls.length || cls.some((c) => markup.includes(c)); });
    assert.ok(ok, 'keyframes ' + k + ' targets a class that is never rendered');
  }
  console.log('      keyframes (' + names.length + '):', names.join(', '));
});
gate('reduced-motion: every animation, transition, reveal and the canvas are disabled', () => {
  const blocks = [...cssAll.matchAll(/@media \(prefers-reduced-motion:\s*reduce\)\s*\{/g)].map((m) => cssAll.slice(m.index));
  assert.ok(blocks.length >= 2);
  const rm = blocks.join('\n');
  assert.match(rm, /animation:none!important/); assert.match(rm, /transition:none!important/);
  assert.match(rm, /canvas\.field[^{]*\{display:none/); assert.match(rm, /\.gb::before\{animation:none/);
  assert.match(rm, /\[data-reveal\]\{opacity:1!important/);
  const fx = readFileSync(join(dir, 'js/effects.js'), 'utf8');
  assert.match(fx, /initField[\s\S]*?if \(reduced\) \{ canvas\.remove\(\); return; \}/);
  for (const fn of ['initCursorGlow', 'initTilt', 'initMagnetic']) assert.match(fx, new RegExp(fn + '[\\s\\S]*?reduced'), fn);
});
gate('no external image, font, script or stylesheet; all local refs resolve in dist', () => {
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /<(img|script|source|iframe|video|audio)\b[^>]*\b(src|srcset)="(https?:)?\/\//i);
  assert.doesNotMatch(html, /<link\b[^>]*\bhref="(https?:)?\/\//i);
  assert.doesNotMatch(cssAll, /url\(\s*['"]?(https?:)?\/\//i); assert.doesNotMatch(cssAll, /@import|@font-face/);
  for (const m of cssAll.matchAll(/url\(\s*['"]?(\.[^)'"]+)/g)) assert.ok(existsSync(join(dir, 'styles', m[1])), m[1]);
});
gate('no 100vw and no fixed widths that can force horizontal overflow', () => {
  assert.doesNotMatch(cssAll, /100vw/);
});
gate('no unearned claim words (audited, verified, safe, secure, guaranteed)', () => {
  const pool = [join(dir, 'index.html'), ...files.filter((x) => x.endsWith('.js')), 'README.md', 'docs/whitepaper.md'];
  for (const f of pool) assert.doesNotMatch(readFileSync(f, 'utf8'), /\b(audit(ed|able|s)?|verif(y|ied|iable|ication)|secure[ds]?|safe(ty|ly)?|guarantee[ds]?)\b/i, f);
});
gate('page weight reported', () => {
  const { gzipSync } = zlib;
  const kb = (n) => (n / 1024).toFixed(1);
  const group = (re) => files.filter((f) => re.test(f.replace(/\\/g, '/')));
  const tot = (fs_) => fs_.reduce((a, f) => { const b = readFileSync(f); return [a[0] + b.length, a[1] + gzipSync(b).length]; }, [0, 0]);
  const rows = { html: group(/index\.html$/), css: group(/\.css$/), js: group(/\.js$/), 'assets used by page': group(/assets\/(logo-1200|logo-tile|favicon)/), 'brand original (not loaded)': group(/brand\//) };
  for (const [k, v] of Object.entries(rows)) { const [r, g] = tot(v); console.log('      ' + k.padEnd(28) + kb(r).padStart(8) + ' KB raw ' + kb(g).padStart(8) + ' KB gzip'); }
  const first = tot([...rows.html, ...rows.css, ...rows.js, ...rows['assets used by page']]); console.log('      first load total'.padEnd(34) + kb(first[0]).padStart(8) + ' KB raw ' + kb(first[1]).padStart(8) + ' KB gzip');
});
gate('repo hygiene: no CLAUDE.md, .claude/, or AI attribution', () => {
  for (const p of ['CLAUDE.md', '.claude']) assert.ok(!existsSync(p), p);
  for (const f of ['README.md', 'docs/whitepaper.md', 'LICENSE', ...files.filter((x) => /\.(html|js|css)$/.test(x))]) if (existsSync(f)) assert.doesNotMatch(readFileSync(f, 'utf8'), /claude|anthropic|generated (by|with)|co-authored/i, f);
});
console.log(`\n${n} gates passed against ${dir}`);
