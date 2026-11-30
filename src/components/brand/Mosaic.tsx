import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { motion, type SchemeName } from '@/theme/tokens';

/**
 * The welcome mosaic: campus life as soft tiles on the deep green band. Five white tiles carry
 * the app's sections; the warm tile in the middle is Health, the centre of everything.
 *
 * Pattern legend: "." empty, "a"–"c" leaf tints, "z" a plain warm tile, "1"–"5" section tiles.
 */
const PATTERN = ['..a.b.', '.b1a..', 'a.c2.b', '.a3zc.', 'b.4c5a', '..b.a.'];
/** Rows 1–4 still hold all five section tiles: the short version for phones. */
const COMPACT = PATTERN.slice(1, 5);

const SECTION_ICONS: Record<string, IconName> = {
  '1': 'announcements',
  '2': 'study',
  '3': 'campus',
  '4': 'home',
  '5': 'health',
};

/** Decorative tile colours, tuned to read on the band colour of each scheme. */
const FILLS: Record<SchemeName, Record<string, string>> = {
  light: { a: '#2E7D52', b: '#3C8F61', c: '#5FAF80', z: '#F98733', tile: '#F4FBF6', icon: '#1F6B41', warmIcon: '#2A1608' },
  dark: { a: '#1F4A32', b: '#2A5C40', c: '#3E7E58', z: '#FF9D52', tile: '#E8F3EC', icon: '#1F6B41', warmIcon: '#2A1406' },
};

type Tile = { key: string; x: number; y: number; order: number; fill: string; icon?: IconName; warm: boolean };

/**
 * The tiles assemble once per app session. Wide screens show the mosaic beside every sign-in
 * form, and replaying the moment on each step would turn it into a wait.
 */
let assembled = false;

export function Mosaic({ width, compact = false }: { width: number; compact?: boolean }) {
  const { scheme } = useTheme();
  const fills = FILLS[scheme];
  const [assemble] = useState(() => !assembled);
  useEffect(() => {
    assembled = true;
  }, []);
  const pattern = compact ? COMPACT : PATTERN;
  const cols = pattern[0]?.length ?? 6;
  const rows = pattern.length;
  const gap = Math.max(4, Math.round(width * 0.025));
  const cell = (width - gap * (cols - 1)) / cols;
  const height = rows * cell + (rows - 1) * gap;
  const radius = cell * 0.26;

  const tiles: Tile[] = [];
  pattern.forEach((line, row) => {
    line.split('').forEach((ch, col) => {
      if (ch === '.') return;
      const icon = SECTION_ICONS[ch];
      const warm = icon === 'health' || ch === 'z';
      tiles.push({
        key: `${row}-${col}`,
        x: col * (cell + gap),
        y: row * (cell + gap),
        order: row + col,
        fill: warm ? fills.z : icon ? fills.tile : fills[ch],
        icon,
        warm,
      });
    });
  });

  return (
    // Positions are physical, so the mosaic never mirrors.
    <View style={{ width, height, direction: 'ltr' }} aria-hidden>
      {tiles.map((tile) => (
        <MosaicTile
          key={tile.key}
          tile={tile}
          size={cell}
          radius={radius}
          fills={fills}
          assemble={assemble}
        />
      ))}
    </View>
  );
}

/**
 * One tile. On first appearance the tiles settle into place from the top-left corner along the
 * diagonals, on the gentle spring: the welcome screen's one orchestrated moment. Reduced Motion
 * shows the finished mosaic at once.
 */
function MosaicTile({
  tile,
  size,
  radius,
  fills,
  assemble,
}: {
  tile: Tile;
  size: number;
  radius: number;
  fills: Record<string, string>;
  assemble: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const still = reduceMotion || !assemble;
  const progress = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    const delay = 80 + tile.order * 45;
    progress.set(withDelay(delay, withSpring(1, motion.gentle)));
  }, [still, progress, tile.order]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.get() * 1.6),
    transform: [{ scale: 0.55 + 0.45 * progress.get() }],
  }));
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: tile.x,
          top: tile.y,
          width: size,
          height: size,
          borderRadius: radius,
          borderCurve: 'continuous',
          backgroundColor: tile.fill,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {tile.icon ? (
        <Icon
          name={tile.icon}
          size={Math.round(size * 0.46)}
          weight={tile.warm ? 'fill' : 'duotone'}
          color={tile.warm ? fills.warmIcon : fills.icon}
        />
      ) : null}
    </Animated.View>
  );
}
