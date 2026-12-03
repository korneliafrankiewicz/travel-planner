import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatWait } from '../utils/formatWait';
import type { PinError } from '../utils/pinErrors';
import { FormMessage } from './FormMessage';

type PinErrorMessageProps = {
  error: PinError;
  // Called once when a wait after too many wrong guesses is over.
  onWaitOver: () => void;
};

// The wait counts down by itself, one tick a second, and the message goes when it is over.
const WaitingMessage = ({ lockedUntil, onWaitOver }: { lockedUntil: number; onWaitOver: () => void }) => {
  const { t } = useTranslation('auth');
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = (lockedUntil - now) / 1000;

  useEffect(() => {
    if (secondsLeft <= 0) {
      onWaitOver();
      return;
    }
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, onWaitOver]);

  return <FormMessage message={t('pin.errors.waiting', { time: formatWait(secondsLeft) })} />;
};

// A message about the PIN under the keypad, announced by screen readers.
export const PinErrorMessage = ({ error, onWaitOver }: PinErrorMessageProps) => {
  const { t } = useTranslation('auth');

  switch (error.type) {
    case 'mismatch':
      return <FormMessage message={t('pin.errors.mismatch')} />;
    case 'wrong':
      return <FormMessage message={t('pin.errors.wrong')} />;
    case 'wrongWithAttempts':
      return (
        <FormMessage message={t('pin.errors.wrongWithAttempts', { count: error.attemptsLeft })} />
      );
    case 'waiting':
      return <WaitingMessage lockedUntil={error.lockedUntil} onWaitOver={onWaitOver} />;
    case 'saveFailed':
      return <FormMessage message={t('pin.errors.saveFailed')} />;
    case 'unsupported':
      return <FormMessage message={t('pin.errors.unsupported')} />;
  }
};
