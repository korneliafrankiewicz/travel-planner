import { useEffect } from 'react';
import { AppState } from 'react-native';

import { usePinStore } from './pinStore';

// Only `background` starts the clock. `inactive` also happens while the system shows its own
// dialog (the Face ID prompt, for one), and that must not lock the app it is helping to unlock.
export const useAutoLock = () => {
  useEffect(() => {
    let leftAt: number | null = null;

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        leftAt = Date.now();
        return;
      }
      if (state === 'active' && leftAt !== null) {
        const awayMs = Date.now() - leftAt;
        leftAt = null;
        usePinStore.getState().lockIfAwayTooLong(awayMs);
      }
    });

    return () => subscription.remove();
  }, []);
};
