import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { REPORT_ICON } from '@/components/campus/CampusRows';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { tx } from '@/i18n/tx';
import { REPORT_CATEGORIES, useSubmitReport, type ReportCategory } from '@/lib/campus';
import { cn } from '@/lib/cn';
import { useTheme } from '@/theme/ThemeProvider';

/** Report something broken: what kind, where, what's wrong. */
export default function NewReport() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const submit = useSubmitReport();
  const [category, setCategory] = useState<ReportCategory>('other');
  const [place, setPlace] = useState('');
  const [description, setDescription] = useState('');

  return (
    <Screen width="form" safeTop={false} keyboard>
      <View className="gap-5 pt-4">
        <View className="gap-2">
          <Text variant="label">{t('campus.report.category')}</Text>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel={t('campus.report.category')}>
            {REPORT_CATEGORIES.map((c) => {
              const selected = c === category;
              const label = tx(t, `campus.report.categories.${c}`);
              return (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  aria-checked={selected}
                  accessibilityLabel={label}
                  onPress={() => setCategory(c)}
                  className={cn(
                    'min-h-11 flex-row items-center gap-2 rounded-full border-[1.5px] px-3.5',
                    selected ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:bg-surface-2/60 active:bg-surface-2',
                  )}
                >
                  <Icon name={REPORT_ICON[c]} size={18} color={selected ? colors['on-primary-soft'] : colors['ink-2']} weight={selected ? 'fill' : 'regular'} />
                  <Text variant="label" tone={selected ? 'on-primary-soft' : 'ink'}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <TextField label={t('campus.report.place')} hint={t('campus.report.placeHint')} value={place} onChangeText={setPlace} maxLength={200} />
        <TextField label={t('campus.report.description')} value={description} onChangeText={setDescription} multiline maxLength={1000} />
        {submit.error ? <Notice tone="danger">{tx(t, `campus.errors.${submit.error.code}`)}</Notice> : null}
        <Button
          label={t('campus.report.send')}
          icon="send"
          size="lg"
          fullWidth
          loading={submit.isPending}
          onPress={() => submit.mutate({ category, place: place.trim(), description: description.trim() }, { onSuccess: () => router.back() })}
        />
      </View>
    </Screen>
  );
}
