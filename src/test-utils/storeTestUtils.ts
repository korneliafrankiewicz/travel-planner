import AsyncStorage from '@react-native-async-storage/async-storage';

type Persisted = { persist: { hasHydrated: () => boolean } };

export const waitForHydration = async (store: Persisted): Promise<void> => {
  for (let attempt = 0; attempt < 100 && !store.persist.hasHydrated(); attempt++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  if (!store.persist.hasHydrated()) {
    throw new Error('The store did not finish hydrating');
  }
};

export const flushStorage = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export const launchApp = <Modules>(load: () => Modules, setup?: () => void): Modules => {
  let modules!: Modules;
  jest.isolateModules(() => {
    jest.doMock('@react-native-async-storage/async-storage', () => ({
      __esModule: true,
      default: AsyncStorage,
    }));
    setup?.();
    modules = load();
  });
  return modules;
};
