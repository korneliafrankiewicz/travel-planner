import { useTranslation } from 'react-i18next';

import { isSyncAvailable, syncNow } from '@/modules/trips/sync/syncEngine';

import { useSyncHint } from '../hooks/useSyncHint';
import { SettingsRow } from './SettingsRow';
import { SettingsSection } from './SettingsSection';

export const SyncSection = () => {
  const { t } = useTranslation('settings');
  const hint = useSyncHint();

  if (!isSyncAvailable()) {
    return null;
  }

  return (
    <SettingsSection title={t('sections.sync')}>
      <SettingsRow title={t('sync.title')} hint={hint} onPress={() => void syncNow()} />
    </SettingsSection>
  );
};
