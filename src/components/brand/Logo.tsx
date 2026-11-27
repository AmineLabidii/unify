import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { Text, type Tone } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { tileColors } from '@/theme/tokens';

/**
 * The Unify mark: a "U" set in seven mosaic tiles, with one warm tile joining at the top.
 * Source of truth for the app icon too (assets/brand/mark.svg mirrors these coordinates).
 */
const CELL = 10;
const GAP = 2;
const MARK_TILES: [col: number, row: number, tone: number][] = [
  [0, 0, 1],
  [0, 1, 0],
  [0, 2, 0],
  [1, 2, 0],
  [2, 2, 0],
  [2, 1, 1],
  [2, 0, 4],
];

type MarkProps = {
  size?: number;
  /** Render all tiles in one colour (on the deep green band, say). */
  mono?: string;
};

export function LogoMark({ size = 32, mono }: MarkProps) {
  const { scheme } = useTheme();
  const palette = tileColors[scheme];
  return (
    <Svg width={size} height={size} viewBox="0 0 34 34">
      {MARK_TILES.map(([col, row, tone]) => (
        <Rect
          key={`${col}-${row}`}
          x={col * (CELL + GAP)}
          y={row * (CELL + GAP)}
          width={CELL}
          height={CELL}
          rx={3}
          fill={mono && tone !== 4 ? mono : palette[tone]}
        />
      ))}
    </Svg>
  );
}

type LogoProps = {
  size?: number;
  tone?: Tone;
  mono?: string;
};

/** Mark and wordmark. The name stays "Unify" in every language. */
export function Logo({ size = 28, tone = 'ink', mono }: LogoProps) {
  return (
    <View
      // A logo keeps its shape in every language, so it never mirrors in Arabic.
      className="flex-row items-center gap-2.5"
      style={{ direction: 'ltr' }}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Unify"
    >
      <LogoMark size={size} mono={mono} />
      <Text
        variant="heading"
        tone={tone}
        style={{ fontSize: size * 0.82, lineHeight: size, letterSpacing: -0.4 }}
        maxFontSizeMultiplier={1.2}
      >
        unify
      </Text>
    </View>
  );
}
