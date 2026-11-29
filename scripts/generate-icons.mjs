// Renders every app icon from the Unify mark: a "U" set in seven mosaic tiles.
// The coordinates match src/components/brand/Logo.tsx. Run: npm run icons
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (file) => join(root, 'assets', file);

const BAND = '#1F6B41'; // palette.light.band
const TILES = [
  [0, 0, 'b'],
  [0, 1, 'a'],
  [0, 2, 'a'],
  [1, 2, 'a'],
  [2, 2, 'a'],
  [2, 1, 'b'],
  [2, 0, 'z'],
];

/** The mark as SVG tiles inside a 34×34 box, scaled and placed at (x, y) with `size`. */
function markTiles({ x, y, size, colors }) {
  const scale = size / 34;
  return TILES.map(([col, row, tone]) => {
    const left = x + col * 12 * scale;
    const top = y + row * 12 * scale;
    const side = 10 * scale;
    return `<rect x="${left}" y="${top}" width="${side}" height="${side}" rx="${3 * scale}" fill="${colors[tone]}"/>`;
  }).join('');
}

const onGreen = { a: '#F4FBF6', b: '#B0E0C0', z: '#F98733' };
const onLight = { a: '#2F9259', b: '#4FAE76', z: '#F98733' };
const mono = { a: '#FFFFFF', b: '#FFFFFF', z: '#FFFFFF' };

function svg(size, body, background) {
  const bg = background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg}${body}</svg>`;
}

function render(file, markup) {
  const png = new Resvg(markup, { fitTo: { mode: 'original' } }).render().asPng();
  mkdirSync(dirname(out(file)), { recursive: true });
  writeFileSync(out(file), png);
  console.log(`wrote assets/${file}`);
}

const centred = (canvas, share) => {
  const size = canvas * share;
  return { x: (canvas - size) / 2, y: (canvas - size) / 2, size };
};

// The source of truth, for designers and docs.
writeFileSync(out('brand/mark.svg'), svg(340, markTiles({ x: 0, y: 0, size: 340, colors: onLight })));
writeFileSync(out('brand/icon.svg'), svg(1024, markTiles({ ...centred(1024, 0.54), colors: onGreen }), BAND));
console.log('wrote assets/brand/mark.svg, assets/brand/icon.svg');

// iOS + generic icon: full-bleed green square (the OS rounds the corners).
render('images/icon.png', svg(1024, markTiles({ ...centred(1024, 0.54), colors: onGreen }), BAND));
// Android adaptive icon: the mark stays inside the 66% safe zone.
render('images/android-icon-foreground.png', svg(1024, markTiles({ ...centred(1024, 0.42), colors: onGreen })));
render('images/android-icon-background.png', svg(1024, '', BAND));
render('images/android-icon-monochrome.png', svg(1024, markTiles({ ...centred(1024, 0.42), colors: mono })));
// Android notification icon: Android draws it as a white silhouette (tinted with the
// "color" in app.json), so the mark is plain white on transparent.
render('images/notification-icon.png', svg(96, markTiles({ ...centred(96, 0.75), colors: mono })));
// Splash: the coloured mark on the ground colour (set in app.json).
render('images/splash-icon.png', svg(512, markTiles({ x: 0, y: 0, size: 512, colors: onLight })));
// Favicon: small green tile.
render('images/favicon.png', svg(96, `<rect width="96" height="96" rx="22" fill="${BAND}"/>${markTiles({ ...centred(96, 0.6), colors: onGreen })}`));
