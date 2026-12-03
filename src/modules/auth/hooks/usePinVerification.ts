import { useCallback, useRef, useState } from 'react';

import { usePinStore } from '@/shared/auth/pinStore';
import { useSessionStore } from '@/shared/auth/sessionStore';

import { toPinError, type PinError } from '../utils/pinErrors';

// Checks a PIN the user entered against the saved one, and keeps what the screen needs to show:
// whether a check is running and what went wrong. Used by the unlock screen and by the screens
// that ask for the current PIN before changing or removing it.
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

  // Resolves to true when the PIN is right. Otherwise the screen shows `error`, or, when this
  // was the last guess allowed, the user is logged out and the navigation leaves the screen.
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
          // Either every guess was used or the PIN cannot be read any more. The password is
          // the way back in.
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
