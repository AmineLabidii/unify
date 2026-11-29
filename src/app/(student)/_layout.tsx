import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { RoleGate } from '@/components/auth/RoleGate';
import { useLayout } from '@/components/layout/useLayout';
import { AccountButton } from '@/components/navigation/AccountButton';
import { AppTabBar, type TabMeta } from '@/components/navigation/TabBar';
import { useClubPushes } from '@/lib/push';
import { useTheme } from '@/theme/ThemeProvider';

export default function StudentLayout() {
  return (
    <RoleGate role="student">
      <StudentTabs />
    </RoleGate>
  );
}

/** The five student sections: bottom bar on phones, side rail on wide screens. */
function StudentTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { rail } = useLayout();
  // Phones: keep this device's club-post notifications current and open a post when one is tapped.
  useClubPushes();

  const meta: Record<string, TabMeta> = {
    home: { icon: 'home', label: t('tabs.home') },
    health: { icon: 'health', label: t('tabs.health') },
    study: { icon: 'study', label: t('tabs.study') },
    campus: { icon: 'campus', label: t('tabs.campus') },
    announcements: {
      icon: 'announcements',
      label: t('tabs.announcements'),
      shortLabel: t('tabs.announcementsShort'),
    },
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: rail ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: colors.ground },
      }}
      tabBar={(props) => (
        <AppTabBar
          {...props}
          mode={rail ? 'rail' : 'bottom'}
          meta={meta}
          footer={<AccountButton settingsHref="/home/settings" />}
        />
      )}
    >
      <Tabs.Screen name="home" options={{ title: meta.home?.label }} />
      <Tabs.Screen name="health" options={{ title: meta.health?.label }} />
      <Tabs.Screen name="study" options={{ title: meta.study?.label }} />
      <Tabs.Screen name="campus" options={{ title: meta.campus?.label }} />
      <Tabs.Screen name="announcements" options={{ title: meta.announcements?.label }} />
    </Tabs>
  );
}
