import { rmSync, mkdirSync, cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const fixture = process.argv.includes('--fixture');
const out = fixture ? process.argv[process.argv.indexOf('--fixture') + 1] || '.fixture' : 'dist';
const LOGO_SRC = 'brand/LOGO COMMANCE PNG...png';
const LOGO_DST = 'brand/commance-logo.png';

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync('src', out, { recursive: true });

// the logo from brand/ is copied explicitly into the build output
if (!existsSync(LOGO_SRC)) { console.error('missing', LOGO_SRC); process.exit(1); }
mkdirSync(join(out, 'brand'), { recursive: true });
cpSync(LOGO_SRC, join(out, LOGO_DST));

if (fixture) {
  // test-only build: both gates stated so the stated branch renders. Never written to dist/.
  const p = join(out, 'js/register.js');
  let s = readFileSync(p, 'utf8');
  s = s.replace("ca:     { state: 'absent', value: null }", "ca:     { state: 'stated', value: 'So11111111111111111111111111111111111111112' }")
       .replace("x:      { state: 'absent', url: null }", "x:      { state: 'stated', url: 'https://x.com/commance_fixture' }")
       .replace("github: { state: 'absent', url: null }", "github: { state: 'stated', url: 'https://github.com/commance-fixture' }");
  writeFileSync(p, s);
}

// verify logo wiring: every local asset the page references must exist in the output
const html = readFileSync(join(out, 'index.html'), 'utf8');
const refs = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
const missing = refs.filter((r) => !existsSync(join(out, r)));
if (missing.length) { console.error('index.html references missing files:', missing); process.exit(1); }
if (!refs.includes('./assets/logo-1200.png')) { console.error('index.html does not reference the logo'); process.exit(1); }
console.log(`built ${out}/ — ${refs.length} local refs resolved, logo at ./assets/logo-1200.png and ${LOGO_DST}`);
