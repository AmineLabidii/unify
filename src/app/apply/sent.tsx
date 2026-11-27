import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Surface } from '@/components/ui/Surface';
import { Text } from '@/components/ui/Text';
import { referenceOf } from '@/lib/applications';
import { useTheme } from '@/theme/ThemeProvider';

/** After applying: what happens next, and a reference to keep. */
export default function ApplicationSent() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string; name?: string; email?: string; university?: string }>();
  const steps = [
    t('apply.sent.step1'),
    t('apply.sent.step2', { email: params.email ?? '' }),
    t('apply.sent.step3'),
  ];

  return (
    <AuthScaffold>
      <View className="gap-6 pt-6">
        <View
          className="h-14 w-14 items-center justify-center rounded-lg bg-primary-soft"
          style={{ borderCurve: 'continuous' }}
        >
          <Icon name="checkCircle" size={30} color={colors['on-primary-soft']} weight="duotone" />
        </View>
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {t('apply.sent.title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {t('apply.sent.body', { name: params.name ?? '', university: params.university ?? '' })}
          </Text>
        </View>

        <View className="gap-3">
          <Text variant="subheading" accessibilityRole="header">
            {t('apply.sent.nextTitle')}
          </Text>
          {steps.map((step, index) => (
            <View key={step} className="flex-row items-start gap-3">
              <View className="h-7 w-7 items-center justify-center rounded-full bg-primary-soft">
                <Text variant="micro" tone="on-primary-soft" maxFontSizeMultiplier={1.2}>
                  {index + 1}
                </Text>
              </View>
              <Text variant="body" className="flex-1 pt-0.5">
                {step}
              </Text>
            </View>
          ))}
        </View>

        {params.id ? (
          <Surface className="gap-1 p-4">
            <Text variant="caption" tone="ink-2">
              {t('apply.sent.reference')}
            </Text>
            <Text variant="heading" selectable style={{ letterSpacing: 1.5 }}>
              {referenceOf(params.id)}
            </Text>
            <Text variant="caption" tone="ink-2">
              {t('apply.sent.referenceHint')}
            </Text>
          </Surface>
        ) : null}

        <Button label={t('apply.sent.done')} variant="outline" fullWidth onPress={() => router.replace('/')} />
      </View>
    </AuthScaffold>
  );
}
