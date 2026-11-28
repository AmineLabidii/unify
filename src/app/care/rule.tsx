import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AreaHeader } from '@/components/area/AreaHeader';
import { GLYPHS, levelWord, MEASURE_ICON } from '@/components/health/scales';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Spinner } from '@/components/ui/Spinner';
import { Stepper } from '@/components/ui/Stepper';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { Toggle } from '@/components/ui/Toggle';
import { useLanguage } from '@/i18n/LanguageProvider';
import { tx } from '@/i18n/tx';
import { useCareSettings, useUpdateThresholds, type Thresholds } from '@/lib/care';
import { formatDate } from '@/lib/format';
import type { Level, Measure } from '@/lib/health';
import { useTheme } from '@/theme/ThemeProvider';

type Rule = Omit<Thresholds, 'updatedAt'>;

/**
 * The rule, owned by the psychologists: when a sharing student appears in their list. Each
 * condition is a sentence with steppers, so the judgment stays readable and human. The values
 * start as gentle placeholders for the team to adjust.
 */
export default function RuleScreen() {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const settings = useCareSettings();
  const update = useUpdateThresholds();
  const [draft, setDraft] = useState<Rule | null>(null);

  if (settings.isPending) {
    return (
      <Screen width="reading">
        <Spinner className="mt-16" />
      </Screen>
    );
  }
  if (settings.isError) {
    return (
      <Screen width="reading">
        <Notice tone="danger" className="mt-16">
          {t('care.loadError')}
        </Notice>
      </Screen>
    );
  }

  const saved = settings.data.thresholds;
  const rule: Rule = draft ?? saved;
  const set = (patch: Partial<Rule>) => {
    const next = { ...rule, ...patch };
    // A condition can never need more days than the period you look at.
    next.moodDays = Math.min(next.moodDays, next.windowDays);
    next.sleepDays = Math.min(next.sleepDays, next.windowDays);
    next.stressDays = Math.min(next.stressDays, next.windowDays);
    setDraft(next);
  };
  const days = (n: number) => t('care.rule.windowValue', { count: n });
  const anyOn = rule.moodEnabled || rule.sleepEnabled || rule.stressEnabled;
  const dirty = draft !== null && (Object.keys(draft) as (keyof Rule)[]).some((key) => draft[key] !== saved[key]);

  return (
    <Screen width="reading" keyboard>
      <AreaHeader title={t('care.rule.title')} subtitle={t('care.rule.subtitle')} settingsHref="/care/settings" />
      <View className="mt-4 gap-4">
        {!settings.data.thresholdsUpdatedBy ? <Notice tone="info">{t('care.rule.placeholder')}</Notice> : null}

        <Surface className="p-4">
          <Stepper
            label={t('care.rule.window')}
            value={rule.windowDays}
            min={3}
            max={28}
            format={days}
            onChange={(windowDays) => set({ windowDays })}
          />
        </Surface>

        <Condition
          measure="mood"
          enabled={rule.moodEnabled}
          level={rule.moodAtMost}
          minLevel={1}
          maxLevel={4}
          count={rule.moodDays}
          window={rule.windowDays}
          onToggle={(moodEnabled) => set({ moodEnabled })}
          onLevel={(moodAtMost) => set({ moodAtMost })}
          onCount={(moodDays) => set({ moodDays })}
        />
        <Condition
          measure="sleep"
          enabled={rule.sleepEnabled}
          level={rule.sleepAtMost}
          minLevel={1}
          maxLevel={4}
          count={rule.sleepDays}
          window={rule.windowDays}
          onToggle={(sleepEnabled) => set({ sleepEnabled })}
          onLevel={(sleepAtMost) => set({ sleepAtMost })}
          onCount={(sleepDays) => set({ sleepDays })}
        />
        <Condition
          measure="stress"
          enabled={rule.stressEnabled}
          level={rule.stressAtLeast}
          minLevel={2}
          maxLevel={5}
          count={rule.stressDays}
          window={rule.windowDays}
          onToggle={(stressEnabled) => set({ stressEnabled })}
          onLevel={(stressAtLeast) => set({ stressAtLeast })}
          onCount={(stressDays) => set({ stressDays })}
        />

        <Surface className="gap-2 p-4">
          <Stepper
            label={t('care.rule.cooldown')}
            value={rule.cooldownDays}
            min={0}
            max={90}
            format={days}
            onChange={(cooldownDays) => set({ cooldownDays })}
          />
          <Text variant="caption" tone="ink-2">
            {t('care.rule.cooldownHint')}
          </Text>
        </Surface>

        <Summary rule={rule} />

        {update.isError ? <Notice tone="danger">{tx(t, `care.rule.errors.${update.error.code === 'invalid_input' ? 'invalid_input' : update.error.code === 'network' ? 'network' : 'unknown'}`)}</Notice> : null}
        {update.isSuccess && draft === null ? <Notice tone="success">{t('care.rule.saved')}</Notice> : null}
        <Button
          label={t('care.rule.save')}
          size="lg"
          fullWidth
          disabled={!anyOn || !dirty}
          loading={update.isPending}
          onPress={() => update.mutate(rule, { onSuccess: () => setDraft(null) })}
        />
        {settings.data.thresholdsUpdatedBy && saved.updatedAt ? (
          <Text variant="caption" tone="ink-2">
            {t('care.rule.updated', { name: settings.data.thresholdsUpdatedBy, date: formatDate(saved.updatedAt, localeTag) })}
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

function Condition({
  measure,
  enabled,
  level,
  minLevel,
  maxLevel,
  count,
  window,
  onToggle,
  onLevel,
  onCount,
}: {
  measure: Measure;
  enabled: boolean;
  level: number;
  minLevel: number;
  maxLevel: number;
  count: number;
  window: number;
  onToggle: (on: boolean) => void;
  onLevel: (level: number) => void;
  onCount: (count: number) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { localeTag } = useLanguage();
  const title = t(`care.rule.${measure}`);
  const direction = measure === 'stress' ? 'atLeast' : 'atMost';
  return (
    <Surface className="gap-2 p-4">
      <View className="min-h-12 flex-row items-center gap-3">
        <Icon name={MEASURE_ICON[measure]} size={22} color={colors['ink-2']} />
        <Text variant="body-strong" className="flex-1">
          {title}
        </Text>
        <Toggle label={title} value={enabled} onChange={onToggle} />
      </View>
      <Stepper
        label={direction === 'atLeast' ? t('care.rule.atLeast') : t('care.rule.atMost')}
        value={level}
        min={minLevel}
        max={maxLevel}
        disabled={!enabled}
        format={(v) => levelWord(t, measure, v)}
        onChange={onLevel}
      />
      <Stepper
        label={t('care.rule.onDays')}
        value={count}
        min={1}
        max={window}
        disabled={!enabled}
        format={(v) => t('care.rule.windowValue', { count: v })}
        onChange={onCount}
      />
      <View className="flex-row items-center gap-2 pt-1" style={{ opacity: enabled ? 1 : 0.45 }}>
        <Icon name={GLYPHS[measure][level as Level]} size={16} color={colors['ink-3']} />
        <Text variant="caption" tone="ink-2" className="flex-1">
          {tx(t, `care.rule.line.${measure}`, { level: levelWord(t, measure, level).toLocaleLowerCase(localeTag), count, days: window })}
        </Text>
      </View>
    </Surface>
  );
}

/** The whole rule as one plain sentence list, so the team can read back what they set. */
function Summary({ rule }: { rule: Rule }) {
  const { t } = useTranslation();
  const { localeTag } = useLanguage();
  const lines = (
    [
      ['mood', rule.moodEnabled, rule.moodAtMost, rule.moodDays],
      ['sleep', rule.sleepEnabled, rule.sleepAtMost, rule.sleepDays],
      ['stress', rule.stressEnabled, rule.stressAtLeast, rule.stressDays],
    ] as const
  ).filter(([, on]) => on);
  return (
    <View className="gap-1.5 rounded-lg bg-tint p-4" style={{ borderCurve: 'continuous' }}>
      <Text variant="body-strong">
        {lines.length ? t('care.rule.summary', { days: rule.windowDays }) : t('care.rule.summaryNone')}
      </Text>
      {lines.map(([measure, , level, count]) => (
        <Text key={measure} variant="body" tone="ink-2">
          {tx(t, `care.rule.line.${measure}`, { level: levelWord(t, measure, level).toLocaleLowerCase(localeTag), count, days: rule.windowDays })}
        </Text>
      ))}
    </View>
  );
}
