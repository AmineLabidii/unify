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

/** The owner and administration accounts must have two-step sign-in on before the console opens. */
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
 * The console. The owner (the Unify team) gets applications, moderation, people, universities and
 * the audit log, for every university. A university's administration gets its news and the
 * maintenance reports, at its own university. No route here ever touches health data.
 */
function AdminTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { rail } = useLayout();
  const profile = useProfile();
  const isOwner = profile.data?.role === 'owner';

  const meta: Record<string, TabMeta> = isOwner
    ? {
        applications: { icon: 'clipboard', label: t('admin.tabs.applications') },
        moderation: { icon: 'shield', label: t('admin.tabs.moderation') },
        people: { icon: 'users', label: t('admin.tabs.people') },
        universities: { icon: 'campus', label: t('admin.tabs.universities') },
        audit: { icon: 'scroll', label: t('admin.tabs.audit') },
      }
    : {
        news: { icon: 'announcements', label: t('admin.tabs.news') },
        reports: { icon: 'wrench', label: t('admin.tabs.reports') },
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
      <Tabs.Screen name="applications" options={{ title: t('admin.tabs.applications') }} />
      <Tabs.Screen name="news" options={{ title: t('admin.tabs.news') }} />
      <Tabs.Screen name="reports" options={{ title: t('admin.tabs.reports') }} />
      <Tabs.Screen name="moderation" options={{ title: t('admin.tabs.moderation') }} />
      <Tabs.Screen name="people" options={{ title: t('admin.tabs.people') }} />
      <Tabs.Screen name="universities" options={{ title: t('admin.tabs.universities') }} />
      <Tabs.Screen name="audit" options={{ title: t('admin.tabs.audit') }} />
      <Tabs.Screen name="index" />
      <Tabs.Screen name="settings" options={{ title: t('settings.title') }} />
    </Tabs>
  );
}
