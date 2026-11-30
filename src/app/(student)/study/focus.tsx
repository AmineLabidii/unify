import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { useLayout } from '@/components/layout/useLayout';
import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Stepper } from '@/components/ui/Stepper';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { tx } from '@/i18n/tx';
import { cn } from '@/lib/cn';
import { cancelFocusEnd, scheduleFocusEnd } from '@/lib/focusAlert';
import { AMBIENCE, CUES } from '@/lib/sounds';
import { DEFAULT_PREFS, useFocusPrefs, useSaveFocusPrefs, type Ambience, type Background, type FocusPrefs, type Sound } from '@/lib/study';
import palette from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

type Phase = 'focus' | 'short' | 'long';

/**
 * The focus timer: a ring that empties as time passes, the rounds as small tiles, and your
 * sounds and background. The end time is kept as a timestamp, so the count stays right even
 * if the screen sleeps or the tab is in the background.
 */
export default function Focus() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gutter } = useLayout();
  const { colors } = useTheme();
  const saved = useFocusPrefs();
  const save = useSaveFocusPrefs();
  const prefs = saved.data ?? DEFAULT_PREFS;

  const [phase, setPhase] = useState<Phase>('focus');
  const [round, setRound] = useState(1);
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(prefs.focusMinutes * 60_000);
  const [message, setMessage] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [draft, setDraft] = useState<FocusPrefs | null>(null);
  const endsAt = useRef<number | null>(null);
  const [syncedFor, setSyncedFor] = useState<string | null>(null);

  const length = (p: Phase, from: FocusPrefs = prefs) =>
    (p === 'focus' ? from.focusMinutes : p === 'short' ? from.shortBreak : from.longBreak) * 60_000;

  // When the saved settings arrive or change, an idle timer shows the new length.
  const prefsKey = `${prefs.focusMinutes}-${prefs.shortBreak}-${prefs.longBreak}`;
  if (!running && syncedFor !== prefsKey) {
    setSyncedFor(prefsKey);
    setRemaining(length(phase));
  }

  const cue = useAudioPlayer(prefs.sound === 'none' ? undefined : CUES[prefs.sound]);
  const ambience = useAudioPlayer(prefs.ambience === 'none' ? undefined : AMBIENCE[prefs.ambience]);

  useEffect(() => {
    if (prefs.ambience === 'none') return;
    ambience.loop = true;
    ambience.volume = 0.6;
    if (running && phase === 'focus') ambience.play();
    else ambience.pause();
  }, [ambience, prefs.ambience, running, phase]);

  // Leaving the timer stops it, so its end notice goes too.
  useEffect(() => () => cancelFocusEnd(), []);

  useEffect(() => {
    if (!running) return;
    activateKeepAwakeAsync('focus').catch(() => undefined);
    return () => {
      deactivateKeepAwake('focus').catch(() => undefined);
    };
  }, [running]);

  const finish = () => {
    setRunning(false);
    endsAt.current = null;
    cancelFocusEnd();
    if (prefs.sound !== 'none') {
      cue.seekTo(0).catch(() => undefined);
      cue.play();
    }
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    let next: Phase;
    if (phase === 'focus') {
      next = round >= prefs.rounds ? 'long' : 'short';
      setMessage(t('study.focus.doneFocus'));
    } else {
      next = 'focus';
      setRound(phase === 'long' ? 1 : round + 1);
      setMessage(t('study.focus.doneBreak'));
    }
    setPhase(next);
    setRemaining(length(next));
  };

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = (endsAt.current ?? Date.now()) - Date.now();
      if (left <= 0) finish();
      else setRemaining(left);
    }, 250);
    return () => clearInterval(id);
  });

  const start = () => {
    setMessage(null);
    endsAt.current = Date.now() + remaining;
    setRunning(true);
    // On phones, a notification at the end in case the student leaves the app.
    scheduleFocusEnd(endsAt.current, {
      title: t('study.focus.title'),
      body: phase === 'focus' ? t('study.focus.doneFocus') : t('study.focus.doneBreak'),
      sound: prefs.sound !== 'none',
      channelName: t('study.focus.title'),
    });
  };
  const pause = () => {
    setRunning(false);
    endsAt.current = null;
    cancelFocusEnd();
  };
  const reset = () => {
    pause();
    setPhase('focus');
    setRound(1);
    setRemaining(length('focus'));
    setMessage(null);
  };
  const skip = () => {
    pause();
    finish();
  };

  const look = backgroundLook(prefs.background, colors);
  const total = length(phase);
  const progress = Math.min(1, Math.max(0, 1 - remaining / total));
  const minutes = Math.floor(Math.ceil(remaining / 1000) / 60);
  const seconds = Math.ceil(remaining / 1000) % 60;
  const time = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const size = 248;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;

  return (
    <View className="flex-1" style={{ backgroundColor: look.bg, paddingTop: insets.top }}>
      <View className="h-14 flex-row items-center justify-between" style={{ paddingHorizontal: gutter - 8 }}>
        <RoundIcon icon="close" label={t('study.focus.close')} color={look.ink} onPress={() => (router.canGoBack() ? router.back() : router.replace('/study'))} />
        <RoundIcon
          icon="settings"
          label={showSettings ? t('study.focus.hideSettings') : t('study.focus.settings')}
          color={look.ink}
          onPress={() => setShowSettings(!showSettings)}
        />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 40 }}>
        <View className="w-full max-w-form items-center gap-6 self-center pt-4">
          <Text variant="subheading" style={{ color: look.ink2 }} accessibilityRole="header">
            {tx(t, `study.focus.phase.${phase}`)}
          </Text>
          <View
            style={{ width: size, height: size }}
            accessible
            accessibilityRole="timer"
            accessibilityLabel={`${tx(t, `study.focus.phase.${phase}`)}, ${time}`}
          >
            <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
              <Circle cx={size / 2} cy={size / 2} r={r} stroke={look.track} strokeWidth={stroke} fill="none" />
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={look.ink}
                strokeWidth={stroke}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={circumference * progress}
              />
            </Svg>
            <View className="absolute inset-0 items-center justify-center">
              <Text variant="display" style={{ color: look.ink, fontSize: 56, lineHeight: 64, fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.2}>
                {time}
              </Text>
              <Text variant="caption" style={{ color: look.ink2 }}>
                {t('study.focus.round', { n: round, total: prefs.rounds })}
              </Text>
            </View>
          </View>
          <View className="flex-row gap-2" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {Array.from({ length: prefs.rounds }, (_, i) => (
              <View
                key={i}
                className="h-4 w-4 rounded-[5px]"
                style={{
                  backgroundColor: i < round - 1 || (i === round - 1 && phase !== 'focus') ? look.ink : look.track,
                  // The round in progress gets an outline, so round 1 doesn't look like nothing has started.
                  borderWidth: i === round - 1 && phase === 'focus' ? 2 : 0,
                  borderColor: look.ink,
                  borderCurve: 'continuous',
                }}
              />
            ))}
          </View>
          {/* Media controls keep their order in Arabic too: start over, play, skip. */}
          <View className="flex-row items-center gap-5" style={{ direction: 'ltr' }}>
            <RoundIcon icon="refresh" label={t('study.focus.reset')} color={look.ink} onPress={reset} framed />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={running ? t('study.focus.pause') : remaining < total ? t('study.focus.resume') : t('study.focus.start')}
              onPress={running ? pause : start}
              className="h-20 w-20 items-center justify-center rounded-full active:opacity-90"
              style={{ backgroundColor: look.ink }}
            >
              <Icon name={running ? 'pauseBars' : 'play'} size={34} color={look.bg} weight="fill" />
            </Pressable>
            <RoundIcon icon="skip" label={t('study.focus.skip')} color={look.ink} onPress={skip} framed />
          </View>
          {message ? (
            <Text variant="body-strong" style={{ color: look.ink }} accessibilityLiveRegion="polite" className="text-center">
              {message}
            </Text>
          ) : null}
          {showSettings ? (
            <Settings
              value={draft ?? prefs}
              onChange={setDraft}
              saving={save.isPending}
              saved={save.isSuccess && draft === null}
              onSave={() => draft && save.mutate(draft, { onSuccess: () => setDraft(null) })}
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function backgroundLook(background: Background, colors: Record<string, string>) {
  const withAlpha = (hex: string, alpha: number) => {
    const h = hex.replace('#', '');
    return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${alpha})`;
  };
  switch (background) {
    case 'sea':
    case 'dusk': {
      const look = palette.focus[background];
      return { bg: look.bg, ink: look.ink, ink2: look['ink-2'], track: withAlpha(look.ink, 0.18) };
    }
    case 'paper':
      return { bg: colors.ground!, ink: colors.ink!, ink2: colors['ink-2']!, track: withAlpha(colors.ink!, 0.1) };
    default:
      return { bg: colors.band!, ink: colors['band-ink']!, ink2: colors['band-ink-2']!, track: withAlpha(colors['band-ink']!, 0.18) };
  }
}

function RoundIcon({ icon, label, color, onPress, framed = false }: { icon: IconName; label: string; color: string; onPress: () => void; framed?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      className={cn('h-12 w-12 items-center justify-center rounded-full active:opacity-70', framed && 'border-[1.5px]')}
      style={framed ? { borderColor: color } : undefined}
    >
      <Icon name={icon} size={22} color={color} />
    </Pressable>
  );
}

function Settings({
  value,
  onChange,
  onSave,
  saving,
  saved,
}: {
  value: FocusPrefs;
  onChange: (prefs: FocusPrefs) => void;
  onSave: () => void;
  saving: boolean;
  saved: boolean;
}) {
  const { t } = useTranslation();
  const set = (patch: Partial<FocusPrefs>) => onChange({ ...value, ...patch });
  const minutes = (n: number) => t('study.focus.minutes', { count: n });
  return (
    <Surface className="w-full gap-4 p-4">
      <Stepper label={t('study.focus.focusLength')} value={value.focusMinutes} min={5} max={90} step={5} format={minutes} onChange={(focusMinutes) => set({ focusMinutes })} />
      <Stepper label={t('study.focus.shortLength')} value={value.shortBreak} min={1} max={30} format={minutes} onChange={(shortBreak) => set({ shortBreak })} />
      <Stepper label={t('study.focus.longLength')} value={value.longBreak} min={5} max={60} step={5} format={minutes} onChange={(longBreak) => set({ longBreak })} />
      <Stepper label={t('study.focus.rounds')} value={value.rounds} min={2} max={8} format={(n) => t('study.focus.roundsValue', { count: n })} onChange={(rounds) => set({ rounds })} />
      <Chips<Sound> label={t('study.focus.sound')} value={value.sound} options={['chime', 'bell', 'none']} word={(v) => tx(t, `study.focus.sounds.${v}`)} onChange={(sound) => set({ sound })} />
      <Chips<Ambience> label={t('study.focus.ambience')} value={value.ambience} options={['none', 'keys', 'rain', 'waves', 'brown']} word={(v) => tx(t, `study.focus.ambiences.${v}`)} onChange={(ambience) => set({ ambience })} />
      <Chips<Background> label={t('study.focus.background')} value={value.background} options={['grove', 'sea', 'dusk', 'paper']} word={(v) => tx(t, `study.focus.backgrounds.${v}`)} onChange={(background) => set({ background })} />
      {saved ? <Notice tone="success">{t('study.focus.saved')}</Notice> : null}
      <Button label={t('study.focus.save')} fullWidth loading={saving} onPress={onSave} />
    </Surface>
  );
}

function Chips<T extends string>({ label, value, options, word, onChange }: { label: string; value: T; options: T[]; word: (v: T) => string; onChange: (v: T) => void }) {
  return (
    <View className="gap-2">
      <Text variant="label">{label}</Text>
      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => (
          <Pressable
            key={o}
            accessibilityRole="radio"
            aria-checked={o === value}
            accessibilityLabel={word(o)}
            onPress={() => onChange(o)}
            className={cn(
              'min-h-11 items-center justify-center rounded-full border-[1.5px] px-3.5',
              o === value ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2/60 active:bg-surface-2',
            )}
          >
            <Text variant="label" tone={o === value ? 'on-primary-soft' : 'ink'}>
              {word(o)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
