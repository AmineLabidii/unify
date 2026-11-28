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
// Labels inside the mood fills (Health): the day number or level word on each tile.
for (const scheme of ['light', 'dark']) {
  const { fill, ink } = palette.mood[scheme];
  fill.forEach((bg, i) => {
    const value = ratio(ink[i], bg);
    const ok = value >= 4.5;
    if (!ok) failures += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${scheme.padEnd(5)} mood ${i + 1} label: ${value.toFixed(2)} (needs 4.5)`);
  });
}
// Focus-timer backgrounds.
for (const [name, look] of Object.entries(palette.focus)) {
  for (const key of ['ink', 'ink-2']) {
    const value = ratio(look[key], look.bg);
    const ok = value >= 4.5;
    if (!ok) failures += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} focus ${name} ${key}: ${value.toFixed(2)} (needs 4.5)`);
  }
}
if (failures) {
  console.error(`\n${failures} pair(s) below WCAG AA.`);
  process.exit(1);
}
console.log('\nAll pairs pass WCAG AA.');
