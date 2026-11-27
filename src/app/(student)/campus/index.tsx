import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { EmptyLine, Section } from '@/components/ui/Section';

/** Campus: lost and found, and maintenance reports (built in milestone 4). */
export default function Campus() {
  const { t } = useTranslation();
  return (
    <Screen width="reading">
      <ScreenHeader title={t('campus.title')} subtitle={t('campus.subtitle')} />
      <Section title={t('campus.lostFound.title')}>
        <EmptyLine>{t('campus.lostFound.empty')}</EmptyLine>
      </Section>
      <Section title={t('campus.reports.title')}>
        <EmptyLine>{t('campus.reports.empty')}</EmptyLine>
      </Section>
    </Screen>
  );
}
