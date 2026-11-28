import { useTranslation } from 'react-i18next';
import type { ActivityIndicatorProps } from 'react-native';
import { ActivityIndicator } from 'react-native';

/**
 * A loading spinner with a name for screen readers ("Loading"), so a page that is still loading
 * says so instead of announcing an unnamed progress bar.
 */
export function Spinner(props: ActivityIndicatorProps) {
  const { t } = useTranslation();
  return <ActivityIndicator accessibilityLabel={t('common.loading')} {...props} />;
}
