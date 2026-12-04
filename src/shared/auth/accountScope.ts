// Some data on the device belongs to one account (the trips and stops). The stores that hold it
// register here, and the session tells them whose data to load. The session store only knows this
// file, never the stores, so `shared` does not depend on a module.
//
// `bindAccountScopes(id)` is called before the app shows anything for that account, so no screen
// ever sees the data of the account that was there before. `bindAccountScopes(null)` is called
// when nobody is logged in; it empties what is in memory without touching what is saved.

export type AccountScopeBinder = (userId: string | null) => Promise<void>;

const binders = new Set<AccountScopeBinder>();

// Returns a function that removes the binder again (tests use it).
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
