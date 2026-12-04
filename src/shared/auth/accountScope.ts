// The session store only knows this file, never the stores, so `shared` does not depend on a module.
// Bind before the app shows anything for an account, so no screen sees the previous account's data.

export type AccountScopeBinder = (userId: string | null) => Promise<void>;

const binders = new Set<AccountScopeBinder>();

export const registerAccountScope = (binder: AccountScopeBinder): (() => void) => {
  binders.add(binder);
  return () => {
    binders.delete(binder);
  };
};

export const bindAccountScopes = async (userId: string | null): Promise<void> => {
  for (const binder of binders) {
    try {
      await binder(userId);
    } catch (error) {
      // A store that cannot switch must not stop a person from logging in.
      if (__DEV__) {
        console.warn('Could not switch an account scoped store.', error);
      }
    }
  }
};
