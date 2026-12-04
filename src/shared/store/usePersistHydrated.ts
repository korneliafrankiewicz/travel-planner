import { useSyncExternalStore } from 'react';

type PersistApi<State> = {
  hasHydrated: () => boolean;
  onFinishHydration: (listener: (state: State) => void) => () => void;
};

export const usePersistHydrated = <State>(persist: PersistApi<State>): boolean =>
  useSyncExternalStore(
    (onChange) => persist.onFinishHydration(onChange),
    () => persist.hasHydrated(),
    () => false,
  );
