import * as Haptics from 'expo-haptics';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RoleGate } from '@/components/auth/RoleGate';
import { CheckinFacts } from '@/components/health/CheckinFacts';
import { LevelOption } from '@/components/health/LevelOption';
import { WeekStrip } from '@/components/health/WeekStrip';
import { useLayout } from '@/components/layout/useLayout';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { useLanguage } from '@/i18n/LanguageProvider';
import { cn } from '@/lib/cn';
import { today as todayDay, weekDays } from '@/lib/days';
import {
  EASIEST_FIRST,
  isHarderDay,
  MEASURES,
  useCheckins,
  useSaveCheckin,
  type Checkin,
  type Level,
  type Measure,
} from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

export default function CheckInRoute() {
  return (
    <RoleGate role="student">
      <Stack.Screen options={{ presentation: Platform.OS === 'ios' ? 'fullScreenModal' : 'card', animation: 'slide_from_bottom' }} />
      <CheckIn />
    </RoleGate>
  );
}

type Answers = Partial<Record<Measure, Level>>;

/**
 * The daily check-in: three questions, one per screen, each a tap. Picking an answer moves on
 * by itself; the last one saves. Then today's tile drops into the week with a soft spring and
 * a success haptic. Opening it again on the same day shows today's answers to change.
 */
function CheckIn() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gutter } = useLayout();
  const day = todayDay();
  const week = weekDays(day);
  const checkins = useCheckins(week[0]!, week[6]!);
  const save = useSaveCheckin();

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [done, setDone] = useState<Checkin | null>(null);
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Opening the check-in again today shows today's answers, ready to change.
  const existing = checkins.data?.find((c) => c.day === day);
  if (existing && prefilledFor !== day) {
    setPrefilledFor(day);
    setAnswers({ mood: existing.mood, sleep: existing.sleep, stress: existing.stress });
  }

  useEffect(() => () => {
    if (advance.current) clearTimeout(advance.current);
  }, []);

  const measure = MEASURES[step]!;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/health'));

  const submit = (all: Required<Answers>) => {
    const checkin: Checkin = { day, ...all };
    save.mutate(checkin, {
      onSuccess: (saved) => {
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        setDone(saved);
      },
    });
  };

  const choose = (level: Level) => {
    if (save.isPending) return;
    const next = { ...answers, [measure]: level };
    setAnswers(next);
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
    if (advance.current) clearTimeout(advance.current);
    // A short beat so the choice registers before the next question slides in.
    advance.current = setTimeout(() => {
      if (step < MEASURES.length - 1) {
        setStep(step + 1);
        const nextMeasure = MEASURES[step + 1]!;
        AccessibilityInfo.announceForAccessibility(
          `${t('health.checkin.progress', { n: step + 2 })}. ${t(`health.scale.${nextMeasure}.question`)}`,
        );
      } else if (next.mood && next.sleep && next.stress) {
        submit({ mood: next.mood, sleep: next.sleep, stress: next.stress });
      }
    }, 260);
  };

  const topBar = (
    <View className="h-14 flex-row items-center justify-between" style={{ paddingHorizontal: gutter - 8 }}>
      <View className="w-12">
        {!done && step > 0 ? (
          <IconButton icon="back" label={t('health.checkin.back')} onPress={() => setStep(step - 1)} />
        ) : null}
      </View>
      {done ? <View /> : <Progress step={step} answered={answers} />}
      <View className="w-12 items-end">
        <IconButton icon="close" label={t('health.checkin.close')} onPress={close} />
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-ground" style={{ paddingTop: insets.top }}>
      {topBar}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-form self-center">
          {done ? (
            <Done checkin={done} week={checkins.data} today={day} onClose={close} onTalk={() => router.replace('/health/support')} />
          ) : (
            <StepView key={measure} index={step}>
              <View className="gap-2 pt-4">
                <Text variant="title" accessibilityRole="header">
                  {t(`health.scale.${measure}.question`)}
                </Text>
                <Text variant="body" tone="ink-2">
                  {t(`health.scale.${measure}.hint`)}
                </Text>
              </View>
              <View className="mt-6 gap-2.5" accessibilityRole="radiogroup" accessibilityLabel={t(`health.scale.${measure}.question`)}>
                {EASIEST_FIRST[measure].map((level) => (
                  <LevelOption
                    key={level}
                    measure={measure}
                    level={level}
                    selected={answers[measure] === level}
                    onPress={() => choose(level)}
                  />
                ))}
              </View>
              {save.isPending ? (
                <Text variant="caption" tone="ink-2" className="mt-4" accessibilityLiveRegion="polite">
                  {t('health.checkin.saving')}
                </Text>
              ) : null}
              {save.isError ? (
                <View className="mt-5 gap-3">
                  <Notice tone="danger">{t('health.checkin.error')}</Notice>
                  <Button
                    label={t('health.checkin.retry')}
                    icon="refresh"
                    onPress={() =>
                      answers.mood && answers.sleep && answers.stress
                        ? submit({ mood: answers.mood, sleep: answers.sleep, stress: answers.stress })
                        : undefined
                    }
                  />
                </View>
              ) : null}
            </StepView>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** Each question slides in from the reading direction and fades up. */
function StepView({ index, children }: { index: number; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const { isRTL } = useLanguage();
  const offset = useSharedValue(reduceMotion || index === 0 ? 0 : isRTL ? -28 : 28);
  const opacity = useSharedValue(reduceMotion || index === 0 ? 1 : 0);

  useEffect(() => {
    const curve = { duration: 240, easing: Easing.bezier(0.23, 1, 0.32, 1) };
    offset.set(withTiming(0, curve));
    opacity.set(withTiming(1, curve));
  }, [offset, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: offset.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Three small tiles: answered, current, still to come. */
function Progress({ step, answered }: { step: number; answered: Answers }) {
  const { t } = useTranslation();
  return (
    <View
      className="flex-row gap-1.5"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('health.checkin.progress', { n: step + 1 })}
      aria-valuemin={1}
      aria-valuemax={3}
      aria-valuenow={step + 1}
      aria-valuetext={t('health.checkin.progress', { n: step + 1 })}
    >
      {MEASURES.map((m, i) => (
        <View
          key={m}
          className={cn(
            'h-2.5 w-7 rounded-full',
            i === step ? 'bg-primary' : answered[m] ? 'bg-primary/45' : 'bg-outline/30',
          )}
        />
      ))}
    </View>
  );
}

function IconButton({ icon, label, onPress }: { icon: 'back' | 'close'; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      className="h-11 w-11 items-center justify-center rounded-full hover:bg-surface-2/60 active:bg-surface-2"
    >
      <Icon name={icon} size={22} color={colors.ink} />
    </Pressable>
  );
}

function Done({
  checkin,
  week,
  today,
  onClose,
  onTalk,
}: {
  checkin: Checkin;
  week: Checkin[] | undefined;
  today: string;
  onClose: () => void;
  onTalk: () => void;
}) {
  const { t } = useTranslation();
  const hard = isHarderDay(checkin);
  const days = [...(week ?? []).filter((c) => c.day !== checkin.day), checkin];
  return (
    <View className="gap-6 pt-2">
      <WeekStrip today={today} checkins={days} title={t('health.week.title')} celebrate={checkin.day} />
      <View className="gap-2" accessibilityLiveRegion="polite">
        <Text variant="title" accessibilityRole="header">
          {hard ? t('health.checkin.hardTitle') : t('health.checkin.doneTitle')}
        </Text>
        <Text variant="body" tone="ink-2">
          {hard ? t('health.checkin.hardBody') : t('health.checkin.doneBody')}
        </Text>
      </View>
      <CheckinFacts checkin={checkin} />
      <View className="gap-3">
        <Button label={t('health.checkin.done')} size="lg" fullWidth onPress={onClose} />
        {hard ? <Button label={t('health.checkin.talk')} variant="secondary" icon="lifebuoy" fullWidth onPress={onTalk} /> : null}
      </View>
    </View>
  );
}
