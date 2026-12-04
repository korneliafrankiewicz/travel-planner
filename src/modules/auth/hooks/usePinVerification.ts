import { useCallback, useRef, useState } from 'react';

import { usePinStore } from '@/shared/auth/pinStore';
import { useSessionStore } from '@/shared/auth/sessionStore';

import { toPinError, type PinError } from '../utils/pinErrors';

export const usePinVerification = () => {
  const verifyPin = usePinStore((state) => state.verifyPin);
  const signOut = useSessionStore((state) => state.signOut);
  const [busy, setBusy] = useState(false);
  // A wait that started before the app was closed is still running when it opens again.
  const [error, setError] = useState<PinError | null>(() => {
    const { lockedUntil } = usePinStore.getState();
    return lockedUntil > Date.now() ? { type: 'waiting', lockedUntil } : null;
  });
  // A state value would still be stale between two quick taps, so a ref guards the check.
  const inFlight = useRef(false);

  const clearError = useCallback(() => setError(null), []);

  const verify = async (pin: string): Promise<boolean> => {
    if (inFlight.current) {
      return false;
    }
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await verifyPin(pin);
      switch (result.type) {
        case 'ok':
          return true;
        case 'wrong':
        case 'waiting':
          setError(toPinError(result, Date.now()));
          return false;
        case 'tooManyAttempts':
        case 'noPin':
          await signOut();
          return false;
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return { verify, busy, error, setError, clearError };
};
