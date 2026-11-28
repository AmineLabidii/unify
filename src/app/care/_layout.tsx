import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { RoleGate } from '@/components/auth/RoleGate';
import { useLayout } from '@/components/layout/useLayout';
import { AccountButton } from '@/components/navigation/AccountButton';
import { AppTabBar, type TabMeta } from '@/components/navigation/TabBar';
import { useTheme } from '@/theme/ThemeProvider';

export default function CareLayout() {
  return (
    <RoleGate role="psychologist">
      <CareTabs />
    </RoleGate>
  );
}

/**
 * The psychologist's area: people to check on, booked chats, and the rule that decides who
 * appears. Every screen reads through functions that check consent and university first.
 */
function CareTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { rail } = useLayout();

  const meta: Record<string, TabMeta> = {
    people: { icon: 'users', label: t('care.tabs.people') },
    chats: { icon: 'calendarCheck', label: t('care.tabs.chats') },
    rule: { icon: 'sliders', label: t('care.tabs.rule') },
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: rail ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: colors.ground },
      }}
      tabBar={(props) => (
        <AppTabBar {...props} mode={rail ? 'rail' : 'bottom'} meta={meta} footer={<AccountButton settingsHref="/care/settings" />} />
      )}
    >
      <Tabs.Screen name="people" options={{ title: meta.people?.label }} />
      <Tabs.Screen name="chats" options={{ title: meta.chats?.label }} />
      <Tabs.Screen name="rule" options={{ title: meta.rule?.label }} />
      <Tabs.Screen name="index" />
      <Tabs.Screen name="settings" options={{ title: t('settings.title') }} />
    </Tabs>
  );
}
