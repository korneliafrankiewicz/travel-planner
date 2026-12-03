import { useEffect } from 'react';
import { AppState } from 'react-native';

import { usePinStore } from './pinStore';

// Locks the app when it comes back after being out of sight for longer than the person chose in
// Settings > Security > Lock after. Call it once, in the root layout.
//
// Only `background` starts the clock. `inactive` also happens while the system shows its own
// dialog (the Face ID prompt, for one), and that must not lock the app it is helping to unlock.
// The time is kept in memory only: if the system ends the app while it is away, the next start is
// a cold start, which always asks for the PIN.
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
