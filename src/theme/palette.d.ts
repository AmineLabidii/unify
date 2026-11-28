type Scheme = {
  ground: string;
  surface: string;
  'surface-2': string;
  tint: string;
  band: string;
  'band-ink': string;
  'band-ink-2': string;
  line: string;
  outline: string;
  ink: string;
  'ink-2': string;
  'ink-3': string;
  primary: string;
  'primary-pressed': string;
  'on-primary': string;
  'primary-soft': string;
  'on-primary-soft': string;
  'primary-text': string;
  accent: string;
  'on-accent': string;
  'accent-soft': string;
  'on-accent-soft': string;
  danger: string;
  'danger-soft': string;
  pomegranate: string;
  'pomegranate-soft': string;
  honey: string;
  'honey-soft': string;
  sea: string;
  'sea-soft': string;
  shadow: string;
};

declare const palette: {
  light: Scheme;
  dark: Scheme;
  tiles: { light: string[]; dark: string[] };
  mood: Record<'light' | 'dark', { fill: string[]; ink: string[] }>;
  focus: Record<'sea' | 'dusk', { bg: string; ink: string; 'ink-2': string }>;
  contrastPairs: [keyof Scheme, keyof Scheme, number][];
  tailwindColors(): Record<string, string>;
  cssVariables(scheme: 'light' | 'dark'): Record<string, string>;
  toTriplet(hex: string): string;
};

export = palette;
