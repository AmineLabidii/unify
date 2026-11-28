import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Spinner } from '@/components/ui/Spinner';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { Toggle } from '@/components/ui/Toggle';
import { TextField } from '@/components/ui/TextField';
import { tx } from '@/i18n/tx';
import { useCareSettings, useUpdateService } from '@/lib/care';
import type { CareService } from '@/lib/health';

/**
 * What students see on "Need to talk?": the service's name, where and when to find it, and how
 * to reach it. Also the care team's choice about anonymous campus trends for the administration.
 */
export default function ServiceDetails() {
  const { t } = useTranslation();
  const settings = useCareSettings();
  const update = useUpdateService();
  const [draft, setDraft] = useState<CareService | null>(null);
  const [share, setShare] = useState<boolean | null>(null);

  if (settings.isPending) {
    return (
      <Screen width="form" safeTop={false}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }
  if (settings.isError) {
    return (
      <Screen width="form" safeTop={false}>
        <Notice tone="danger" className="mt-6">
          {t('care.loadError')}
        </Notice>
      </Screen>
    );
  }

  const service = draft ?? settings.data.service;
  const aggregates = share ?? settings.data.shareAggregates;
  const field = (key: keyof CareService) => ({
    value: service[key] ?? '',
    onChangeText: (value: string) => setDraft({ ...service, [key]: value }),
  });
  const errorCode = update.error?.code;
  const error = errorCode ? tx(t, `care.service.errors.${errorCode === 'invalid_input' || errorCode === 'network' ? errorCode : 'unknown'}`) : null;

  return (
    <Screen width="form" safeTop={false} keyboard>
      <View className="gap-4 pt-4">
        <Text variant="body" tone="ink-2">
          {t('care.service.subtitle')}
        </Text>
        <TextField label={t('care.service.name')} {...field('name')} maxLength={120} />
        <TextField label={t('care.service.place')} {...field('place')} maxLength={200} />
        <TextField label={t('care.service.hours')} {...field('hours')} maxLength={200} />
        <TextField
          label={t('care.service.email')}
          {...field('email')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          maxLength={200}
        />
        <TextField label={t('care.service.phone')} {...field('phone')} keyboardType="phone-pad" maxLength={24} />

        <Surface className="flex-row items-start gap-4 p-4">
          <View className="flex-1 gap-1">
            <Text variant="body-strong">{t('care.service.aggregates')}</Text>
            <Text variant="caption" tone="ink-2">
              {t('care.service.aggregatesBody')}
            </Text>
          </View>
          <Toggle label={t('care.service.aggregates')} value={aggregates} onChange={setShare} />
        </Surface>

        {error ? <Notice tone="danger">{error}</Notice> : null}
        {update.isSuccess && draft === null && share === null ? <Notice tone="success">{t('care.service.saved')}</Notice> : null}
        <Button
          label={t('care.service.save')}
          size="lg"
          fullWidth
          disabled={draft === null && share === null}
          loading={update.isPending}
          onPress={() =>
            update.mutate(
              {
                service: Object.fromEntries(
                  Object.entries(service).map(([k, v]) => [k, typeof v === 'string' && v.trim() ? v.trim() : null]),
                ) as CareService,
                shareAggregates: aggregates,
              },
              {
                onSuccess: () => {
                  setDraft(null);
                  setShare(null);
                },
              },
            )
          }
        />
      </View>
    </Screen>
  );
}
