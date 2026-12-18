// One-off asset pipeline: reads brand/ pixels, writes src/assets/*.
// Logo RGBA PNG has pure-black transparent regions (alpha 0, rgb 0,0,0), so every
// resize is done on premultiplied pixels to keep black from bleeding into edges.
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';

const SRC = 'brand/LOGO COMMANCE PNG...png';
const out = 'src/assets';
mkdirSync(out, { recursive: true });

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
console.log('IHDR-equivalent', W, H, 'channels', info.channels);

// alpha histogram + black-transparent census
let hist = [0, 0, 0, 0], blackT = 0;
let minx = W, miny = H, maxx = -1, maxy = -1;
const colAlpha = new Uint32Array(W);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4, a = data[o + 3];
  hist[a === 0 ? 0 : a < 128 ? 1 : a < 255 ? 2 : 3]++;
  if (a === 0 && !data[o] && !data[o + 1] && !data[o + 2]) blackT++;
  if (a > 8) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; colAlpha[x]++; }
}
console.log('alpha [0, <128, <255, 255]', hist, 'pure-black transparent', blackT, 'bbox', minx, miny, maxx, maxy);

// premultiply the whole image once, crop, resize, un-premultiply
const pre = Buffer.alloc(data.length);
for (let i = 0; i < data.length; i += 4) {
  const a = data[i + 3] / 255;
  pre[i] = Math.round(data[i] * a); pre[i + 1] = Math.round(data[i + 1] * a);
  pre[i + 2] = Math.round(data[i + 2] * a); pre[i + 3] = data[i + 3];
}
const pad = 24;
const cx = Math.max(0, minx - pad), cy = Math.max(0, miny - pad);
const cw = Math.min(W, maxx + pad) - cx, ch = Math.min(H, maxy + pad) - cy;
// sharp resizes premultiplied internally for RGBA; we hand it premultiplied-and-flagged pixels.
async function resizePre(buf, w, h, tw) {
  const r = await sharp(buf, { raw: { width: w, height: h, channels: 4, premultiplied: true } })
    .resize({ width: tw, kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
  const o = Buffer.from(r.data);
  for (let i = 0; i < o.length; i += 4) { // un-premultiply
    const a = o[i + 3]; if (a === 0) continue;
    const k = 255 / a; o[i] = Math.min(255, Math.round(o[i] * k)); o[i + 1] = Math.min(255, Math.round(o[i + 1] * k)); o[i + 2] = Math.min(255, Math.round(o[i + 2] * k));
  }
  return { buf: o, w: r.info.width, h: r.info.height };
}
const cropped = await sharp(pre, { raw: { width: W, height: H, channels: 4 } })
  .extract({ left: cx, top: cy, width: cw, height: ch }).raw().toBuffer();
for (const tw of [1200, 640]) {
  const r = await resizePre(cropped, cw, ch, tw);
  await sharp(r.buf, { raw: { width: r.w, height: r.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${out}/logo-${tw}.png`);
  // fringe check: translucent pixels must not be darker than the logo's darkest real outline
  let dark = 0; for (let i = 0; i < r.buf.length; i += 4) if (r.buf[i + 3] > 0 && r.buf[i + 3] < 255 && r.buf[i] + r.buf[i + 1] + r.buf[i + 2] < 120) dark++;
  console.log(`logo-${tw}.png`, r.w, 'x', r.h, 'dark-fringe px', dark);
}

// ---- favicon: first letter "C" traced from the real pixel grid ----
let x0 = minx, x1 = minx;
while (colAlpha[x1 + 1] > 0 && x1 < maxx) x1++;      // first connected run of columns = the "C"
let y0 = H, y1 = -1;
for (let y = 0; y < H; y++) for (let x = x0; x <= x1; x++) if (data[(y * W + x) * 4 + 3] > 8) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
const gw = x1 - x0 + 1, gh = y1 - y0 + 1;
const GH = 26, GW = Math.max(1, Math.round(GH * gw / gh));
// palette sampled from logo glyph percentiles (see tokens.css provenance)
const PAL = ['#a61d02', '#f88b01', '#fd9c04', '#fcc703', '#fbfb65'].map(h => [h, [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))]);
const near = (r, g, b) => PAL.reduce((best, p) => { const d = (p[1][0] - r) ** 2 + (p[1][1] - g) ** 2 + (p[1][2] - b) ** 2; return d < best[0] ? [d, p[0]] : best; }, [1e12, ''])[1];
const grid = [];
for (let gy = 0; gy < GH; gy++) { grid.push([]); for (let gx = 0; gx < GW; gx++) {
  const sx0 = x0 + Math.floor(gx * gw / GW), sx1 = x0 + Math.floor((gx + 1) * gw / GW);
  const sy0 = y0 + Math.floor(gy * gh / GH), sy1 = y0 + Math.floor((gy + 1) * gh / GH);
  let r = 0, g = 0, b = 0, aSum = 0, n = 0;
  for (let y = sy0; y < Math.max(sy1, sy0 + 1); y++) for (let x = sx0; x < Math.max(sx1, sx0 + 1); x++) {
    const o = (y * W + x) * 4, a = data[o + 3]; n++; if (a > 0) { r += data[o] * a; g += data[o + 1] * a; b += data[o + 2] * a; aSum += a; }
  }
  grid[gy].push(aSum / n > 110 ? near(r / aSum, g / aSum, b / aSum) : null);
} }
const ox = Math.floor((32 - GW) / 2), oy = Math.floor((32 - GH) / 2);
let rects = '';
for (let gy = 0; gy < GH; gy++) { let gx = 0; while (gx < GW) { const c = grid[gy][gx]; if (!c) { gx++; continue; } let e = gx; while (e + 1 < GW && grid[gy][e + 1] === c) e++; rects += `<rect x="${ox + gx}" y="${oy + gy}" width="${e - gx + 1}" height="1" fill="${c}"/>`; gx = e + 1; } }
writeFileSync(`${out}/favicon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges"><rect width="32" height="32" rx="7" fill="#070707"/>${rects}</svg>\n`);
console.log('favicon grid', GW, 'x', GH, 'from source C', gw, 'x', gh);

// ---- square tile for the own-token row: the traced "C" on a transparent square ----
{
  const p = 8, tx0 = Math.max(0, x0 - p), ty0 = Math.max(0, y0 - p);
  const tw = Math.min(W, x1 + p) - tx0, th = Math.min(H, y1 + p) - ty0;
  const crop = await sharp(pre, { raw: { width: W, height: H, channels: 4 } }).extract({ left: tx0, top: ty0, width: tw, height: th }).raw().toBuffer();
  const S = 128, scale = (S - 12) / th, nw = Math.round(tw * scale);
  const r = await resizePre(crop, tw, th, nw);
  await sharp(r.buf, { raw: { width: r.w, height: r.h, channels: 4 } })
    .extend({ top: Math.floor((S - r.h) / 2), bottom: S - r.h - Math.floor((S - r.h) / 2), left: Math.floor((S - r.w) / 2), right: S - r.w - Math.floor((S - r.w) / 2), background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 }).toFile(`${out}/logo-tile.png`);
  console.log('logo-tile.png 128x128');
}
