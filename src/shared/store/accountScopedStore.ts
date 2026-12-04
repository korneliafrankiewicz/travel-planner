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
  // The name the store was saved under before it was kept per account (e.g. "trips"). The data is
  // saved as "<baseName>.<userId>" now.
  baseName: string;
  // What a store holds for an account that has nothing saved yet.
  initialState: () => Partial<State>;
  // What it holds when nobody is logged in.
  emptyState: () => Partial<State>;
};

// Data saved before it was kept per account sits under the plain name. The first account that
// logs in takes it over, once, so an update never makes someone's trips disappear.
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
    // Nothing to adopt, or storage is not working; the store starts from its defaults.
  }
};

// Makes a persisted Zustand store hold the data of one account at a time. Each account is saved
// under its own name ("trips.<userId>"), so logging in as someone else never shows or changes the
// data of the account before.
//
// While the store is switched it is parked under a name that nothing reads, because changing the
// state writes it to storage under the current name, and that must not be the name of an account
// whose data is still to be loaded (or has just been left).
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
    // The saved data is merged into this state, so an account with nothing saved starts from it.
    store.setState(initialState());
    store.persist.setOptions({ name });
    await store.persist.rehydrate();
  });
};
