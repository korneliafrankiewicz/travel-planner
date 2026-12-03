export type PinFlowMode = 'set' | 'change' | 'remove';
export type PinFlowStep = 'current' | 'new' | 'confirm';

// The mode comes from the route (`/set-pin?mode=change`). Anything else means "set".
export const parseMode = (value: string | undefined): PinFlowMode =>
  value === 'change' || value === 'remove' ? value : 'set';

// Setting a PIN starts with the new one. Changing or removing starts with the current one, so
// that someone who picks up an unlocked phone cannot swap or drop the PIN.
export const firstStep = (mode: PinFlowMode): PinFlowStep => (mode === 'set' ? 'new' : 'current');

// The title and subtitle of a step, as translation keys of the `auth` namespace.
export const getCopyKeys = (mode: PinFlowMode, step: PinFlowStep) => {
  if (step === 'confirm') {
    return { title: 'pin.set.confirmTitle', subtitle: 'pin.set.confirmSubtitle' } as const;
  }
  if (step === 'current') {
    return mode === 'remove'
      ? ({ title: 'pin.remove.title', subtitle: 'pin.remove.subtitle' } as const)
      : ({ title: 'pin.change.currentTitle', subtitle: 'pin.change.currentSubtitle' } as const);
  }
  return mode === 'change'
    ? ({ title: 'pin.change.newTitle', subtitle: 'pin.set.subtitle' } as const)
    : ({ title: 'pin.set.title', subtitle: 'pin.set.subtitle' } as const);
};
