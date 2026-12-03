import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getBiometricStatus } from '@/shared/auth/biometrics';
import type { LockAfter } from '@/shared/auth/pinLockAfter';
import { usePinStatus, usePinStore } from '@/shared/auth/pinStore';

// A reason why a switch could not do what it was asked to. The screen shows it in a dialog.
export type SecurityDialogKey =
  | 'pinUnavailable'
  | 'biometricNeedsPin'
  | 'biometricNoHardware'
  | 'biometricNotEnrolled'
  | 'biometricNotRecognized'
  | 'biometricLockedOut'
  | 'biometricFailed';

export type SecurityDialog = {
  key: SecurityDialogKey;
  // The system's own word for what went wrong, for `biometricFailed`.
  code?: string;
};

// What the Security section of Settings does. The PIN and the biometric switches only show the
// state; tapping one starts the change, or explains why it cannot happen.
export const useSecuritySettings = () => {
  const router = useRouter();
  const { t } = useTranslation('auth');
  const pinStatus = usePinStatus();
  const pinSupported = usePinStore((state) => state.supported);
  const biometricEnabled = usePinStore((state) => state.biometricEnabled);
  const enableBiometric = usePinStore((state) => state.enableBiometric);
  const disableBiometric = usePinStore((state) => state.disableBiometric);
  const lockAfter = usePinStore((state) => state.lockAfter);
  const setLockAfter = usePinStore((state) => state.setLockAfter);
  const [lockAfterOpen, setLockAfterOpen] = useState(false);
  const [dialog, setDialog] = useState<SecurityDialog | null>(null);
  // The system dialog takes a moment to appear, so a second tap must not start a second one.
  const busy = useRef(false);

  const pinOn = pinStatus === 'set';

  // Turning the lock on or off is a flow of its own: a new PIN twice, or the current PIN.
  const togglePin = () => {
    if (!pinSupported) {
      setDialog({ key: 'pinUnavailable' });
      return;
    }
    router.push(pinOn ? { pathname: '/set-pin', params: { mode: 'remove' } } : '/set-pin');
  };

  const changePin = () => router.push({ pathname: '/set-pin', params: { mode: 'change' } });

  const toggleBiometric = async () => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    try {
      // Turning it off needs nothing from the device, so it always works.
      if (biometricEnabled) {
        await disableBiometric();
        return;
      }
      if (!pinSupported) {
        setDialog({ key: 'pinUnavailable' });
        return;
      }
      if (!pinOn) {
        setDialog({ key: 'biometricNeedsPin' });
        return;
      }
      // Asked now and not remembered: Face ID may have been set up since the screen opened.
      const status = await getBiometricStatus();
      if (status !== 'available') {
        setDialog({ key: status === 'noHardware' ? 'biometricNoHardware' : 'biometricNotEnrolled' });
        return;
      }
      // The system asks the person to pass once, so it is known that it works.
      const result = await enableBiometric({
        message: t('pin.biometric.enablePrompt'),
        cancelLabel: t('pin.biometric.cancel'),
      });
      // Leaving the dialog is the person's choice and needs no answer. Any other failure does:
      // a switch that stays off without a word looks broken.
      if (result.type === 'failed') {
        setDialog(
          result.reason === 'notRecognized'
            ? { key: 'biometricNotRecognized' }
            : result.reason === 'lockedOut'
              ? { key: 'biometricLockedOut' }
              : { key: 'biometricFailed', code: result.code },
        );
      }
    } finally {
      busy.current = false;
    }
  };

  const chooseLockAfter = (value: LockAfter) => {
    void setLockAfter(value);
  };

  return {
    pinOn,
    biometricEnabled,
    lockAfter,
    lockAfterOpen,
    openLockAfter: () => setLockAfterOpen(true),
    closeLockAfter: () => setLockAfterOpen(false),
    chooseLockAfter,
    togglePin,
    changePin,
    toggleBiometric,
    dialog,
    closeDialog: () => setDialog(null),
  };
};
