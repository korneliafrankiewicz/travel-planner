import AsyncStorage from '@react-native-async-storage/async-storage';

import { registerAccountScope } from '@/shared/auth/accountScope';

type PersistedStore<State> = {
  setState: (partial: Partial<State>) => void;
  persist: {
    setOptions: (options: { name: string }) => void;
    rehydrate: () => Promise<void> | void;
  };
};

type ScopeOptions<State> = {
  baseName: string;
  initialState: () => Partial<State>;
  emptyState: () => Partial<State>;
};

const adoptUnscopedData = async (baseName: string, scopedName: string): Promise<void> => {
  try {
    if ((await AsyncStorage.getItem(scopedName)) !== null) {
      return;
    }
    const unscoped = await AsyncStorage.getItem(baseName);
    if (unscoped !== null) {
      await AsyncStorage.setItem(scopedName, unscoped);
      await AsyncStorage.removeItem(baseName);
    }
  } catch {
  }
};

// While switched the store is parked under a name nothing reads: changing state writes it under the current name,
// which must not be an account whose data is still to be loaded.
export const scopeStoreToAccount = <State>(
  store: PersistedStore<State>,
  { baseName, initialState, emptyState }: ScopeOptions<State>,
): (() => void) => {
  const parkedName = `${baseName}.signedOut`;
  return registerAccountScope(async (userId) => {
    store.persist.setOptions({ name: parkedName });
    if (userId === null) {
      store.setState(emptyState());
      return;
    }
    const name = `${baseName}.${userId}`;
    await adoptUnscopedData(baseName, name);
    store.setState(initialState());
    store.persist.setOptions({ name });
    await store.persist.rehydrate();
  });
};
