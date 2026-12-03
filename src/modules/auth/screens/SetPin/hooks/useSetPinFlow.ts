import { useRouter } from 'expo-router';
import { useState } from 'react';

import { usePinStore } from '@/shared/auth/pinStore';

import { usePinVerification } from '../../../hooks/usePinVerification';
import { firstStep, getCopyKeys, type PinFlowMode, type PinFlowStep } from '../utils/pinFlow';

// The steps to set, change or remove the PIN. See `pinFlow.ts` for what each mode asks for.
export const useSetPinFlow = (mode: PinFlowMode) => {
  const router = useRouter();
  const supported = usePinStore((state) => state.supported);
  const setPin = usePinStore((state) => state.setPin);
  const removePin = usePinStore((state) => state.removePin);
  const { verify, busy: verifying, error, setError, clearError } = usePinVerification();

  const [step, setStep] = useState<PinFlowStep>(firstStep(mode));
  const [value, setValue] = useState('');
  // The new PIN as entered the first time, to compare with the confirmation.
  const [firstEntry, setFirstEntry] = useState('');
  const [saving, setSaving] = useState(false);

  // Back to where the screen was opened from. If there is nowhere to go back to, home.
  const close = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const startOver = (nextError: Parameters<typeof setError>[0]) => {
    setError(nextError);
    setFirstEntry('');
    setStep('new');
    setValue('');
  };

  const handleChange = (next: string) => {
    setValue(next);
    if (error !== null && error.type !== 'waiting') {
      clearError();
    }
  };

  const handleComplete = async (pin: string) => {
    if (step === 'current') {
      if (!(await verify(pin))) {
        setValue('');
        return;
      }
      if (mode === 'remove') {
        await removePin();
        close();
        return;
      }
      setStep('new');
      setValue('');
      return;
    }

    if (step === 'new') {
      setFirstEntry(pin);
      setStep('confirm');
      setValue('');
      return;
    }

    if (pin !== firstEntry) {
      startOver({ type: 'mismatch' });
      return;
    }
    setSaving(true);
    const saved = await setPin(pin);
    setSaving(false);
    if (saved) {
      close();
    } else {
      startOver({ type: 'saveFailed' });
    }
  };

  return {
    copy: getCopyKeys(mode, step),
    value,
    // Without secure storage (the web) a PIN cannot be kept, so the screen only says so.
    error: supported ? error : ({ type: 'unsupported' } as const),
    padDisabled: !supported || verifying || saving || error?.type === 'waiting',
    handleChange,
    handleComplete,
    clearError,
  };
};
