import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyLine, Section } from '@/components/ui/Section';

/** Study: resources, study groups and the focus timer (built in milestone 4). */
export default function Study() {
  const { t } = useTranslation();
  return (
    <Screen width="reading">
      <ScreenHeader title={t('study.title')} subtitle={t('study.subtitle')} />
      <Section title={t('study.resources.title')}>
        <EmptyLine>{t('study.resources.empty')}</EmptyLine>
      </Section>
      <Section title={t('study.groups.title')}>
        <EmptyLine>{t('study.groups.empty')}</EmptyLine>
      </Section>
      <Section title={t('study.focus.title')}>
        <EmptyLine>{t('study.focus.body')}</EmptyLine>
      </Section>
    </Screen>
  );
}
