import type { IconWeight } from 'phosphor-react-native';
import { ArrowClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowClockwise';
import { ArrowLeftIcon } from 'phosphor-react-native/src/icons/ArrowLeft';
import { BellIcon } from 'phosphor-react-native/src/icons/Bell';
import { BookOpenIcon } from 'phosphor-react-native/src/icons/BookOpen';
import { BuildingsIcon } from 'phosphor-react-native/src/icons/Buildings';
import { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle';
import { CircleHalfIcon } from 'phosphor-react-native/src/icons/CircleHalf';
import { ClipboardTextIcon } from 'phosphor-react-native/src/icons/ClipboardText';
import { EnvelopeSimpleIcon } from 'phosphor-react-native/src/icons/EnvelopeSimple';
import { EyeIcon } from 'phosphor-react-native/src/icons/Eye';
import { EyeSlashIcon } from 'phosphor-react-native/src/icons/EyeSlash';
import { FolderIcon } from 'phosphor-react-native/src/icons/Folder';
import { GearIcon } from 'phosphor-react-native/src/icons/Gear';
import { HandHeartIcon } from 'phosphor-react-native/src/icons/HandHeart';
import { HeartIcon } from 'phosphor-react-native/src/icons/Heart';
import { HouseIcon } from 'phosphor-react-native/src/icons/House';
import { InfoIcon } from 'phosphor-react-native/src/icons/Info';
import { KeyIcon } from 'phosphor-react-native/src/icons/Key';
import { LeafIcon } from 'phosphor-react-native/src/icons/Leaf';
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { MegaphoneIcon } from 'phosphor-react-native/src/icons/Megaphone';
import { MoonIcon } from 'phosphor-react-native/src/icons/Moon';
import { PauseCircleIcon } from 'phosphor-react-native/src/icons/PauseCircle';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { ScrollIcon } from 'phosphor-react-native/src/icons/Scroll';
import { ShieldCheckIcon } from 'phosphor-react-native/src/icons/ShieldCheck';
import { SignOutIcon } from 'phosphor-react-native/src/icons/SignOut';
import { SunIcon } from 'phosphor-react-native/src/icons/Sun';
import { TagIcon } from 'phosphor-react-native/src/icons/Tag';
import { TimerIcon } from 'phosphor-react-native/src/icons/Timer';
import { TranslateIcon } from 'phosphor-react-native/src/icons/Translate';
import { UserCircleIcon } from 'phosphor-react-native/src/icons/UserCircle';
import { UsersThreeIcon } from 'phosphor-react-native/src/icons/UsersThree';
import { WarningCircleIcon } from 'phosphor-react-native/src/icons/WarningCircle';
import { WrenchIcon } from 'phosphor-react-native/src/icons/Wrench';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { View } from 'react-native';

import { useLanguage } from '@/i18n/LanguageProvider';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * The app's icon set: Phosphor, one rounded family. Icons are imported one by one so the
 * bundle only carries what the app uses. Add an icon here before using it.
 */
const glyphs = {
  home: HouseIcon,
  health: HeartIcon,
  study: BookOpenIcon,
  campus: BuildingsIcon,
  announcements: MegaphoneIcon,
  forward: CaretRightIcon,
  back: ArrowLeftIcon,
  bell: BellIcon,
  calendar: CalendarBlankIcon,
  care: HandHeartIcon,
  check: CheckIcon,
  checkCircle: CheckCircleIcon,
  clipboard: ClipboardTextIcon,
  close: XIcon,
  eye: EyeIcon,
  eyeOff: EyeSlashIcon,
  folder: FolderIcon,
  info: InfoIcon,
  key: KeyIcon,
  language: TranslateIcon,
  leaf: LeafIcon,
  mail: EnvelopeSimpleIcon,
  moon: MoonIcon,
  pause: PauseCircleIcon,
  plus: PlusIcon,
  refresh: ArrowClockwiseIcon,
  scroll: ScrollIcon,
  search: MagnifyingGlassIcon,
  settings: GearIcon,
  shield: ShieldCheckIcon,
  signOut: SignOutIcon,
  sun: SunIcon,
  system: CircleHalfIcon,
  tag: TagIcon,
  timer: TimerIcon,
  user: UserCircleIcon,
  users: UsersThreeIcon,
  warning: WarningCircleIcon,
  wrench: WrenchIcon,
} as const;

export type IconName = keyof typeof glyphs;

/** Icons that point along the reading direction and must mirror in Arabic. */
const directional: ReadonlySet<IconName> = new Set<IconName>(['forward', 'back', 'signOut']);

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  weight?: IconWeight;
  /** Give a label only when the icon means something on its own. Otherwise it is hidden. */
  label?: string;
};

export function Icon({ name, size = 24, color, weight = 'regular', label }: IconProps) {
  const { isRTL } = useLanguage();
  const { colors } = useTheme();
  const Glyph = glyphs[name];
  const mirror = isRTL && directional.has(name);

  return (
    <View
      accessible={Boolean(label)}
      accessibilityLabel={label}
      accessibilityRole={label ? 'image' : undefined}
      aria-hidden={!label}
      style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      <Glyph size={size} color={color ?? colors.ink} weight={weight} />
    </View>
  );
}
