import { useEffect } from 'react';
import { AppState } from 'react-native';

import { syncNow } from './syncEngine';
import { useSyncQueueStore } from './syncQueueStore';

export const SYNC_DELAY_MS = 2_000;

export const useSyncTriggers = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    void syncNow();

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncNow();
      }
    });

    const unsubscribe = useSyncQueueStore.subscribe((state, previous) => {
      const added = state.entries.some((entry) => !previous.entries.includes(entry));
      if (added) {
        if (timer !== null) {
          clearTimeout(timer);
        }
        timer = setTimeout(() => void syncNow(), SYNC_DELAY_MS);
      }
    });

    return () => {
      appState.remove();
      unsubscribe();
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [enabled]);
};
