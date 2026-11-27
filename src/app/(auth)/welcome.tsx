import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { LANGUAGES, type Language } from '@/i18n';
import { useLanguage } from '@/i18n/LanguageProvider';

export default function Welcome() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, setLanguage } = useLanguage();

  return (
    <AuthScaffold hero>
      <View className="flex-1 justify-between gap-10 pt-8">
        <View className="gap-3">
          <Text variant="display" accessibilityRole="header">
            {t('welcome.headline')}
          </Text>
          <Text variant="body" tone="ink-2">
            {t('welcome.body')}
          </Text>
        </View>
        <View className="gap-3">
          <Button
            label={t('welcome.createAccount')}
            size="lg"
            fullWidth
            onPress={() => router.push('/create-account')}
          />
          <Button
            label={t('welcome.signIn')}
            size="lg"
            variant="outline"
            fullWidth
            onPress={() => router.push('/sign-in')}
          />
          <View className="mt-5">
            <Segmented<Language>
              label={t('welcome.language')}
              value={language}
              onChange={setLanguage}
              options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
            />
          </View>
        </View>
      </View>
    </AuthScaffold>
  );
}
