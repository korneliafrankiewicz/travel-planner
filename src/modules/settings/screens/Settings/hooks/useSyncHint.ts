import { useTranslation } from 'react-i18next';

import { useSyncQueueStore } from '@/modules/trips/sync/syncQueueStore';
import { useSyncStatusStore } from '@/modules/trips/sync/syncStatusStore';

export const useSyncHint = (): string => {
  const { t, i18n } = useTranslation('settings');
  const { phase, lastSyncedAt, rejected } = useSyncStatusStore();
  const waiting = useSyncQueueStore((state) => state.entries.length);

  const parts: string[] = [];
  if (phase === 'syncing') {
    parts.push(t('sync.status.syncing'));
  } else if (phase === 'offline') {
    parts.push(t('sync.status.offline'));
  } else if (phase === 'retrying') {
    parts.push(t('sync.status.retrying'));
  } else if (lastSyncedAt === null) {
    parts.push(t('sync.status.notSynced'));
  } else {
    const time = new Date(lastSyncedAt).toLocaleTimeString(i18n.language, {
      hour: '2-digit',
      minute: '2-digit',
    });
    parts.push(t('sync.status.synced', { time }));
  }
  if (waiting > 0 && phase !== 'syncing') {
    parts.push(t('sync.status.waiting', { count: waiting }));
  }
  if (rejected > 0) {
    parts.push(t('sync.status.failed', { count: rejected }));
  }
  return parts.join(' · ');
};
