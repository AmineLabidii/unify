// Checks every text/background pair in src/theme/palette.js against WCAG AA, in both themes.
// Run after changing a colour: npm run check:contrast
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const palette = require('../src/theme/palette.js');

const channel = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function luminance(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(h.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

let failures = 0;
for (const scheme of ['light', 'dark']) {
  for (const [fg, bg, min] of palette.contrastPairs) {
    const value = ratio(palette[scheme][fg], palette[scheme][bg]);
    const ok = value >= min;
    if (!ok) failures += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${scheme.padEnd(5)} ${fg} on ${bg}: ${value.toFixed(2)} (needs ${min})`);
  }
}
if (failures) {
  console.error(`\n${failures} pair(s) below WCAG AA.`);
  process.exit(1);
}
console.log('\nAll pairs pass WCAG AA.');
