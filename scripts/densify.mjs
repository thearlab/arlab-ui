// One-off density pass (plans/ui-density-responsive.md, stage 1): shrinks the large hard-coded heights and spacings in
// the Contour CSS by one scale, outside touch rules ((pointer: coarse) keeps 44px). Run once: node scripts/densify.mjs
import fs from 'node:fs';
import path from 'node:path';

import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('../src/contour/', import.meta.url));
// Pass 2 (Laure, 4 Dec: "even less bulky"): node scripts/densify.mjs --pass2 runs a second, smaller step on the result.
const PASS2 = process.argv.includes('--pass2'), PASS3 = process.argv.includes('--pass3');
const HEIGHT = PASS3 ? { 72: 48, 68: 44, 64: 44, 60: 40, 58: 40, 56: 40, 54: 38, 52: 36, 50: 36 } : PASS2 ? { 40: 34, 38: 32, 36: 30, 34: 28, 32: 28, 30: 26 } : { 48: 40, 46: 38, 44: 36, 42: 34, 40: 32, 38: 32, 36: 30, 35: 30, 34: 30 };
const SPACE = PASS3 ? { 19: 12, 17: 12, 15: 10, 13: 10, 11: 8 } : PASS2 ? { 24: 16, 22: 16, 20: 14, 18: 12, 16: 12, 14: 10 } : { 32: 24, 30: 22, 28: 20, 26: 18, 25: 18, 24: 18, 23: 16, 22: 16, 21: 16, 20: 14 };
const props = /^(min-height|height|padding|padding-top|padding-bottom|padding-left|padding-right|padding-block|padding-inline|gap|row-gap|column-gap)$/;

export function densify(css) {
  let out = '', depth = [], last = 0;
  const re = /[{}]/g;
  let m;
  while ((m = re.exec(css))) {
    const chunk = css.slice(last, m.index + 1);
    last = m.index + 1;
    if (m[0] === '{') { depth.push(chunk); out += chunk; continue; }
    out += rewrite(chunk, depth); depth.pop();
  }
  return out + css.slice(last);
}

function rewrite(decl, depth) {
  if (depth.some((d) => /pointer\s*:\s*coarse/.test(d))) return decl;
  // A square (width or flex-basis equal to the height) shrinks on both sides, so icons and avatars keep their shape.
  const squares = new Set();
  decl.replace(/(?:^|[\s{;])(?:min-)?height\s*:\s*(\d+)px/g, (_, n) => { if (HEIGHT[n]) squares.add(n); return _; });
  return decl.replace(/(^|[\s{;])([a-z-]+)(\s*:\s*)([^;}]*)/g, (all, pre, prop, colon, value) => {
    const isWidth = /^(min-width|width|max-width|flex|flex-basis)$/.test(prop);
    if (!props.test(prop) && !isWidth) return all;
    const map = /height/.test(prop) || isWidth ? HEIGHT : SPACE;
    return pre + prop + colon + value.replace(/(?<![\w.-])(\d+)px\b/g, (px, n) => (map[n] && (!isWidth || squares.has(n)) ? `${map[n]}px` : px));
  });
}

if (process.argv[1]?.endsWith('densify.mjs') && !PASS2 && !PASS3 || PASS2 || PASS3) {
  // self-check
  const t = densify('.a{min-height:44px;padding:22px 20px;margin:24px}@media (pointer: coarse){.a{min-height:44px}}.b{height:calc(100% - 40px);gap:12px}.c{width:40px;height:40px;flex:0 0 40px}.d{width:40px;height:20px}');
  const want = '.a{min-height:36px;padding:16px 14px;margin:24px}@media (pointer: coarse){.a{min-height:44px}}.b{height:calc(100% - 32px);gap:12px}.c{width:32px;height:32px;flex:0 0 32px}.d{width:40px;height:20px}';
  if (!PASS2 && !PASS3 && t !== want) { console.error('self-check failed\n' + t + '\n' + want); process.exit(1); }
  if (process.argv.includes('--check')) { console.log('densify self-check passed'); process.exit(0); }
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.css'))) {
    const p = path.join(dir, f), s = fs.readFileSync(p, 'utf8'), d = densify(s);
    if (d !== s) { fs.writeFileSync(p, d); console.log('densified', f); }
  }
}
