import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { createSafeJsonStorage } from '@/shared/store/safeStorage';
import { usePersistHydrated } from '@/shared/store/usePersistHydrated';

import { bindAccountScopes } from './accountScope';
import { forgetLoginOfEarlierInstall, SESSION_STORAGE_KEY } from './freshInstall';
import { authService } from './authService';
import { usePinStore } from './pinStore';
import { clearToken, loadToken, saveToken } from './tokenStorage';
import { AuthError, type Credentials, type SignUpInput, type User } from './types';

export type SessionStatus =
  | 'loading'
  | 'signedOut'
  | 'signedIn';

type SessionState = {
  status: SessionStatus;
  user: User | null;
  restore: () => Promise<void>;
  signIn: (credentials: Credentials) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string, clearLocalData?: () => void | Promise<void>) => Promise<void>;
};

const userSchema = z.object({ id: z.string().min(1), name: z.string(), email: z.string() });

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      status: 'loading',
      user: null,

      restore: async () => {
        await forgetLoginOfEarlierInstall();
        const token = await loadToken();
        if (token === null) {
          await usePinStore.getState().removePin();
          await bindAccountScopes(null);
          set({ status: 'signedOut', user: null });
          return;
        }
        try {
          const user = await authService.getUser(token);
          await bindAccountScopes(user.id);
          set({ status: 'signedIn', user });
        } catch (error) {
          if (error instanceof AuthError && error.code === 'invalidSession') {
            await clearToken();
            await usePinStore.getState().removePin();
            await bindAccountScopes(null);
            set({ status: 'signedOut', user: null });
            return;
          }
          // Offline or service down: stay signed in with the saved user; the token is checked again at the next start.
          const savedUser = get().user;
          await bindAccountScopes(savedUser?.id ?? null);
          set(savedUser !== null ? { status: 'signedIn' } : { status: 'signedOut' });
        }
      },

      signIn: async (credentials) => {
        const { token, user } = await authService.signIn(credentials);
        await saveToken(token);
        await bindAccountScopes(user.id);
        set({ status: 'signedIn', user });
      },

      signUp: async (input) => {
        const { token, user } = await authService.signUp(input);
        await saveToken(token);
        // Set before the status changes, so the app never shows a screen first.
        usePinStore.getState().offerPin();
        await bindAccountScopes(user.id);
        set({ status: 'signedIn', user });
      },

      signOut: async () => {
        const token = await loadToken();
        if (token !== null) {
          try {
            await authService.signOut(token);
          } catch {
          }
        }
        await clearToken();
        await usePinStore.getState().removePin();
        await bindAccountScopes(null);
        set({ status: 'signedOut', user: null });
      },

      deleteAccount: async (password, clearLocalData) => {
        const token = await loadToken();
        if (token === null) {
          throw new AuthError('invalidSession');
        }
        await authService.deleteAccount(token, password);
        // The account is gone, so from here on the device is cleaned up whatever happens.
        await clearToken();
        await usePinStore.getState().removePin();
        await clearLocalData?.();
        await bindAccountScopes(null);
        set({ status: 'signedOut', user: null });
      },
    }),
    {
      name: SESSION_STORAGE_KEY,
      version: 1,
      storage: createSafeJsonStorage<{ user: User | null }>(),
      // Only the user is saved, never the token (it lives in secure storage).
      partialize: ({ user }) => ({ user }),
      merge: (persisted, current) => {
        const parsed = userSchema.nullable().safeParse((persisted as { user?: unknown } | undefined)?.user);
        return { ...current, user: parsed.success ? parsed.data : null };
      },
    },
  ),
);

export const useSessionStatus = (): SessionStatus => useSessionStore((state) => state.status);

export const useCurrentUser = (): User | null => useSessionStore((state) => state.user);

export const useSessionHydrated = (): boolean => usePersistHydrated(useSessionStore.persist);
