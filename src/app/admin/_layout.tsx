import { Tabs } from 'expo-router/js-tabs';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { TwoStepSetup } from '@/components/admin/TwoStepSetup';
import { SplashView } from '@/components/system/SplashView';
import { useTwoStep } from '@/lib/auth';
import { RoleGate } from '@/components/auth/RoleGate';
import { useLayout } from '@/components/layout/useLayout';
import { AccountButton } from '@/components/navigation/AccountButton';
import { AppTabBar, type TabMeta } from '@/components/navigation/TabBar';
import { useProfile } from '@/lib/profile';
import { useTheme } from '@/theme/ThemeProvider';

export default function AdminLayout() {
  return (
    <RoleGate role={['admin', 'owner']}>
      <TwoStepGate>
        <AdminTabs />
      </TwoStepGate>
    </RoleGate>
  );
}

/** Admins and the owner must have two-step sign-in on before the console opens. */
function TwoStepGate({ children }: { children: ReactNode }) {
  const twoStep = useTwoStep();
  const [settingUp, setSettingUp] = useState(false);
  if (!twoStep.loaded) return <SplashView />;
  if (!twoStep.enabled || settingUp) {
    // Setup ends with a sign-out, so the next session passes the second factor.
    return <TwoStepSetup onStart={() => setSettingUp(true)} />;
  }
  return <>{children}</>;
}

/**
 * The admin console: applications, people, audit log, plus universities for the owner (who
 * sees every university). No route here ever touches health data.
 */
function AdminTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { rail } = useLayout();
  const profile = useProfile();
  const isOwner = profile.data?.role === 'owner';

  const meta: Record<string, TabMeta> = {
    applications: { icon: 'clipboard', label: t('admin.tabs.applications') },
    news: { icon: 'announcements', label: t('admin.tabs.news') },
    // Campus maintenance is the university's admins' job; the owner gets Universities instead.
    ...(isOwner ? {} : { reports: { icon: 'wrench' as const, label: t('admin.tabs.reports') } }),
    people: { icon: 'users', label: t('admin.tabs.people') },
    ...(isOwner ? { universities: { icon: 'campus' as const, label: t('admin.tabs.universities') } } : {}),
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
      <Tabs.Screen name="news" options={{ title: meta.news?.label }} />
      <Tabs.Screen name="reports" options={{ title: t('admin.tabs.reports') }} />
      <Tabs.Screen name="people" options={{ title: meta.people?.label }} />
      <Tabs.Screen name="universities" options={{ title: t('admin.tabs.universities') }} />
      <Tabs.Screen name="audit" options={{ title: meta.audit?.label }} />
      <Tabs.Screen name="index" />
      <Tabs.Screen name="settings" options={{ title: t('settings.title') }} />
    </Tabs>
  );
}
