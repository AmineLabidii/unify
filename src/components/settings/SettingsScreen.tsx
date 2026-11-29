import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { ClubPushSection } from '@/components/settings/ClubPushSection';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { Section } from '@/components/ui/Section';
import { Segmented } from '@/components/ui/Segmented';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { LANGUAGES, directionOf, type Language } from '@/i18n';
import { useLanguage } from '@/i18n/LanguageProvider';
import { useSession } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';

/**
 * Appearance, language and account. Shared by every role's area. `standalone` draws its own
 * title, for areas where Settings is a screen of its own rather than a pushed page.
 */
export function SettingsScreen({ standalone = false, extra }: { standalone?: boolean; extra?: ReactNode }) {
  const { t } = useTranslation();
  const { preference, setPreference } = useTheme();
  const { language, setLanguage } = useLanguage();
  const session = useSession();
  const profile = useProfile();

  const changeLanguage = (next: Language) => {
    if (next !== language) setLanguage(next);
  };
  const directionWillChange = (next: Language) => directionOf(next) !== directionOf(language);

  return (
    <Screen width="reading" safeTop={standalone}>
      {standalone ? <ScreenHeader title={t('settings.title')} /> : null}
      {extra ? <View className="pt-6">{extra}</View> : null}
      <Section title={t('settings.appearance')} first={!extra} className={extra ? undefined : 'pt-6'}>
        <Segmented<ThemePreference>
          label={t('settings.theme.label')}
          value={preference}
          onChange={setPreference}
          options={[
            { value: 'system', label: t('settings.theme.system'), icon: 'system' },
            { value: 'light', label: t('settings.theme.light'), icon: 'sun' },
            { value: 'dark', label: t('settings.theme.dark'), icon: 'moon' },
          ]}
        />
      </Section>

      <Section title={t('settings.language')}>
        <Segmented<Language>
          label={t('settings.language')}
          value={language}
          onChange={changeLanguage}
          options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
        />
        {Platform.OS !== 'web' && LANGUAGES.some((l) => directionWillChange(l.code)) ? (
          <Text variant="caption" tone="ink-2">
            {t('settings.restartNote')}
          </Text>
        ) : null}
      </Section>

      {profile.data?.role === 'student' ? <ClubPushSection /> : null}

      <Section title={t('settings.account')}>
        <Surface>
          <ListRow
            title={t('settings.email')}
            value={profile.data?.email ?? (session.status === 'signed-in' ? (session.email ?? '') : '')}
            divider
          />
          <ListRow
            title={t('settings.role')}
            value={profile.data ? t(`roles.${profile.data.role}`) : ''}
            divider
          />
          <ListRow title={t('settings.university')} value={profile.data?.university.name ?? ''} />
        </Surface>
        <View className="mt-3">
          <Button
            label={t('common.signOut')}
            icon="signOut"
            variant="outline"
            onPress={() => session.signOut()}
          />
        </View>
      </Section>
    </Screen>
  );
}
