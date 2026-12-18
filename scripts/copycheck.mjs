// Shared-2-gram check between this site's copy and a reference text file (path as argv[2]).
import { readFileSync } from 'node:fs';
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ');
const strs = (j) => [...j.matchAll(/(['"`])((?:\\.|(?!\1).){6,}?)\1/g)].map((m) => m[2]).filter((s) => s.split(' ').length > 2 && !/[<>={}()\-_$#\/]/.test(s)).join(' ');
const words = (t) => t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
const bg = (w) => new Set(w.slice(1).map((x, i) => w[i] + ' ' + x));
const mine = words(strip(readFileSync('src/index.html', 'utf8')) + ' ' + strs(readFileSync('src/js/app.js', 'utf8')));
const ref = words(strip(readFileSync(process.argv[2] + '/index.html', 'utf8')) + ' ' + strs(readFileSync(process.argv[2] + '/tracker.js', 'utf8')));
const a = bg(mine), b = bg(ref);
const shared = [...a].filter((x) => b.has(x));
console.log('shared 2-grams:', shared.length, shared);
const sw = new Set(ref); console.log('shared distinctive words:', [...new Set(mine)].filter((w) => sw.has(w) && w.length > 4));
process.exit(shared.length ? 1 : 0);
