import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isBiometricAvailable } from '@/shared/auth/biometrics';
import { usePinStore } from '@/shared/auth/pinStore';

export type BiometricError = 'notRecognized' | 'lockedOut' | 'unavailable';

export const useBiometricUnlock = () => {
  const { t } = useTranslation('auth');
  const enabled = usePinStore((state) => state.biometricEnabled);
  const unlockWithBiometrics = usePinStore((state) => state.unlockWithBiometrics);
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState<BiometricError | null>(null);
  // Two taps in a row must not open two dialogs.
  const inFlight = useRef(false);
  // The dialog opens by itself only once, however often this screen renders.
  const prompted = useRef(false);

  const unlock = useCallback(async () => {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    setError(null);
    try {
      const result = await unlockWithBiometrics({
        message: t('pin.biometric.prompt'),
        cancelLabel: t('pin.biometric.cancel'),
      });
      if (result.type === 'failed') {
        setError(result.reason === 'notSaved' ? 'unavailable' : result.reason);
      }
    } finally {
      inFlight.current = false;
    }
  }, [unlockWithBiometrics, t]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    void isBiometricAvailable().then((ok) => {
      if (!active) {
        return;
      }
      setAvailable(ok);
      if (ok && !prompted.current) {
        prompted.current = true;
        void unlock();
      }
    });
    return () => {
      active = false;
    };
  }, [enabled, unlock]);

  return { available: enabled && available, unlock, error };
};
