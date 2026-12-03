import { useState } from 'react';

import { usePinVerification } from '../../../hooks/usePinVerification';

// The state of the unlock screen. When the PIN is right the lock opens and the navigation moves
// the user into the app by itself, so there is nothing to do afterwards.
export const useUnlockPin = () => {
  const { verify, busy, error, clearError } = usePinVerification();
  const [value, setValue] = useState('');

  const handleChange = (next: string) => {
    setValue(next);
    // A new digit starts a new try, so the old message goes.
    if (error !== null && error.type !== 'waiting') {
      clearError();
    }
  };

  const handleComplete = async (pin: string) => {
    const unlocked = await verify(pin);
    if (!unlocked) {
      // Start the next try with empty dots.
      setValue('');
    }
  };

  const waiting = error?.type === 'waiting';

  return {
    value,
    error,
    // The keypad is locked while a check runs and while the user has to wait.
    padDisabled: busy || waiting,
    handleChange,
    handleComplete,
    clearError,
  };
};
