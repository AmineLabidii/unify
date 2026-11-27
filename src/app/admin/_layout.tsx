import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { RoleGate } from '@/components/auth/RoleGate';
import { useLayout } from '@/components/layout/useLayout';
import { AccountButton } from '@/components/navigation/AccountButton';
import { AppTabBar, type TabMeta } from '@/components/navigation/TabBar';
import { useTheme } from '@/theme/ThemeProvider';

export default function AdminLayout() {
  return (
    <RoleGate role="admin">
      <AdminTabs />
    </RoleGate>
  );
}

/** The admin console: applications, people, audit log. No route here ever touches health data. */
function AdminTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { rail } = useLayout();

  const meta: Record<string, TabMeta> = {
    applications: { icon: 'clipboard', label: t('admin.tabs.applications') },
    people: { icon: 'users', label: t('admin.tabs.people') },
    audit: { icon: 'scroll', label: t('admin.tabs.audit') },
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
          footer={<AccountButton settingsHref="/admin/settings" />}
        />
      )}
    >
      <Tabs.Screen name="applications" options={{ title: meta.applications?.label }} />
      <Tabs.Screen name="people" options={{ title: meta.people?.label }} />
      <Tabs.Screen name="audit" options={{ title: meta.audit?.label }} />
      <Tabs.Screen name="index" />
      <Tabs.Screen name="settings" options={{ title: t('settings.title') }} />
    </Tabs>
  );
}
