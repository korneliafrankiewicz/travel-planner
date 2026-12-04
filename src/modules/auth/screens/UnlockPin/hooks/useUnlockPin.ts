import { useState } from 'react';

import { usePinVerification } from '../../../hooks/usePinVerification';

export const useUnlockPin = () => {
  const { verify, busy, error, clearError } = usePinVerification();
  const [value, setValue] = useState('');

  const handleChange = (next: string) => {
    setValue(next);
    if (error !== null && error.type !== 'waiting') {
      clearError();
    }
  };

  const handleComplete = async (pin: string) => {
    const unlocked = await verify(pin);
    if (!unlocked) {
      setValue('');
    }
  };

  const waiting = error?.type === 'waiting';

  return {
    value,
    error,
    padDisabled: busy || waiting,
    handleChange,
    handleComplete,
    clearError,
  };
};
