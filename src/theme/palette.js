/**
 * Unify colour tokens: the one source of truth for colour.
 *
 * Tailwind (NativeWind) reads this file in tailwind.config.js, the ThemeProvider turns it into
 * CSS variables at runtime, and scripts/check-contrast.mjs verifies every text pairing against
 * WCAG AA. Change a colour here, then run `npm run check:contrast`.
 *
 * World: a Tunisian bitter-orange grove. Leaf green is the calm anchor, "zhar" orange brings
 * energy, and pomegranate, honey and sea mark announcement flags. They sit on warm limestone
 * neutrals in light mode and warm olive-black in dark mode.
 *
 * Plain CommonJS so Node tools can require it without a build step.
 */

/** @typedef {Record<string, string>} Scheme */

/** @type {Scheme} */
const light = {
  ground: '#F6F5F1', // app background
  surface: '#FFFFFF', // cards, sheets, bars
  'surface-2': '#EFEDE7', // inputs, chips, sunken areas
  tint: '#EAF5EE', // green-tinted panels and the side rail
  band: '#1F6B41', // the deep green "today" band
  'band-ink': '#FFFFFF',
  'band-ink-2': '#CFE9D9',
  line: '#E4E1D9', // hairlines between rows
  outline: '#8F897E', // input borders (3:1 on surfaces)
  ink: '#23211D', // primary text
  'ink-2': '#5E5A51', // secondary text
  'ink-3': '#6B665C', // tertiary text, placeholders, inactive tabs
  primary: '#237848',
  'primary-pressed': '#1D6040',
  'on-primary': '#FFFFFF',
  'primary-soft': '#DCF1E3',
  'on-primary-soft': '#17482F',
  'primary-text': '#237848', // links and green text on light grounds
  accent: '#F98733',
  'on-accent': '#2A1608',
  'accent-soft': '#FFE8D4',
  'on-accent-soft': '#7A3412',
  danger: '#B03628',
  'danger-soft': '#FBE3DE',
  pomegranate: '#A9372A', // "Important"
  'pomegranate-soft': '#FBE3DE',
  honey: '#8A5A10', // "Deadline"
  'honey-soft': '#FAEFD8',
  sea: '#28627D', // "Info"
  'sea-soft': '#E1EEF4',
  shadow: '#2B2418', // warm shadow colour, used at low opacity
};

/** @type {Scheme} */
const dark = {
  ground: '#121310',
  surface: '#1B1C18',
  'surface-2': '#24251F',
  tint: '#15261B',
  band: '#163A26',
  'band-ink': '#F2F1EA',
  'band-ink-2': '#B5D9C3',
  line: '#2F3029',
  outline: '#77736A',
  ink: '#F2F1EA',
  'ink-2': '#BDB9AD',
  'ink-3': '#9D998E',
  primary: '#5BBF86',
  'primary-pressed': '#78CF9C',
  'on-primary': '#06210F',
  'primary-soft': '#1A3324',
  'on-primary-soft': '#BFE8CF',
  'primary-text': '#6CC893',
  accent: '#FF9D52',
  'on-accent': '#2A1406',
  'accent-soft': '#3A2414',
  'on-accent-soft': '#FFD2AE',
  danger: '#F2836F',
  'danger-soft': '#3A1C17',
  pomegranate: '#F49A88',
  'pomegranate-soft': '#3A1B16',
  honey: '#E9BC6C',
  'honey-soft': '#352813',
  sea: '#8CC3DC',
  'sea-soft': '#13293A',
  shadow: '#000000',
};

/**
 * Mosaic tiles: decorative colours for the logo, the week strip and illustrations.
 * Never used for text.
 */
const tiles = {
  light: ['#2F9259', '#4FAE76', '#7FC99B', '#B0E0C0', '#F98733', '#FFC896'],
  dark: ['#3E9E66', '#5BBF86', '#2A6B47', '#1F4A32', '#FF9D52', '#B8733E'],
};

/**
 * Mood, the one data colour scale in Health. Index 0 is mood 1 (very low), index 4 is mood 5
 * (great). A diverging scale: rainy sea blue for harder days, warm limestone for "okay", sunny
 * zhar orange for good days. Chosen with the dataviz method and its validator: adjacent steps
 * clear CVD ΔE 14.7 and normal-vision ΔE 16 on the light surface, 18.3 and 20.9 on the dark
 * one (OKLab ×100). Each theme has its own steps for its surface. `ink` is the label colour
 * inside each fill (WCAG AA, 4.5:1 or more). Never used as text colour.
 *
 * On the green band (Home, Health) tiles are framed in band-ink and use the light steps inside
 * the frame, since the frame is their surface.
 */
const mood = {
  light: {
    fill: ['#256583', '#77A6BC', '#EFEAE2', '#FDB270', '#D27830'],
    ink: ['#FFFFFF', '#23211D', '#23211D', '#23211D', '#23211D'],
  },
  dark: {
    fill: ['#4EB8E9', '#47768A', '#3B3731', '#90633C', '#F49752'],
    ink: ['#23211D', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#23211D'],
  },
};

/**
 * Focus-timer backgrounds that aren't theme tokens. "grove" uses the band and "paper" the
 * ground, so they follow the theme; these two stay deep in both themes. Checked for contrast.
 */
const focus = {
  sea: { bg: '#1F4E63', ink: '#FFFFFF', 'ink-2': '#CFE3EC' },
  dusk: { bg: '#3D2A22', ink: '#F6EDE4', 'ink-2': '#E2CDBE' },
};

/** Text/background pairs that must pass WCAG AA. Checked by scripts/check-contrast.mjs. */
const contrastPairs = [
  ['ink', 'surface', 4.5],
  ['ink', 'ground', 4.5],
  ['ink-2', 'surface', 4.5],
  ['ink-2', 'ground', 4.5],
  ['ink-2', 'tint', 4.5],
  ['ink-3', 'surface', 4.5],
  ['ink-3', 'surface-2', 4.5],
  ['on-primary', 'primary', 4.5],
  ['primary-text', 'ground', 4.5],
  ['primary-text', 'surface', 4.5],
  ['primary-text', 'tint', 4.5],
  ['on-primary-soft', 'primary-soft', 4.5],
  ['on-accent', 'accent', 4.5],
  ['on-accent-soft', 'accent-soft', 4.5],
  ['danger', 'surface', 4.5],
  ['danger', 'danger-soft', 4.5],
  ['pomegranate', 'pomegranate-soft', 4.5],
  ['honey', 'honey-soft', 4.5],
  ['sea', 'sea-soft', 4.5],
  ['band-ink', 'band', 4.5],
  ['band-ink-2', 'band', 4.5],
  ['band', 'band-ink', 4.5], // the band button: green label on its light fill
  ['outline', 'surface', 3],
  ['outline', 'ground', 3],
];

/** "#RRGGBB" → "R G B", the format Tailwind's <alpha-value> needs. */
function toTriplet(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ');
}

/** Tailwind colour map: every token becomes rgb(var(--c-token) / alpha). */
function tailwindColors() {
  return Object.fromEntries(
    Object.keys(light).map((name) => [name, `rgb(var(--c-${name}) / <alpha-value>)`]),
  );
}

/** CSS-variable map for one scheme, ready for NativeWind's vars(). */
function cssVariables(scheme) {
  const source = scheme === 'dark' ? dark : light;
  return Object.fromEntries(
    Object.entries(source).map(([name, hex]) => [`--c-${name}`, toTriplet(hex)]),
  );
}

module.exports = { light, dark, tiles, mood, focus, contrastPairs, tailwindColors, cssVariables, toTriplet };
