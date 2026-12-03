import { Stack, ThemeProvider as NavigationThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useSettingsHydrated,
  useSettingsStore,
} from '@/modules/settings/screens/Settings/store/settingsStore';
import { useStopsHydrated } from '@/modules/trips/screens/TripList/store/stopsStore';
import { useTripsHydrated } from '@/modules/trips/screens/TripList/store/tripsStore';
import { LockModal } from '@/modules/auth/components/LockModal';
import { usePinStatus, usePinStore } from '@/shared/auth/pinStore';
import {
  useSessionHydrated,
  useSessionStatus,
  useSessionStore,
} from '@/shared/auth/sessionStore';
import { useAutoLock } from '@/shared/auth/useAutoLock';
import '@/shared/i18n';
import { navigationFonts, ThemeProvider, useTheme } from '@/shared/theme';
import { LoadingScreen } from '@/shared/ui/LoadingScreen';

// Keep the native splash screen visible until the persisted settings (theme, language), trips
// and the saved user are loaded and applied, so the app never flashes the wrong theme, language
// or data.
SplashScreen.preventAutoHideAsync();

const NavigationShell = () => {
  const { colors, scheme } = useTheme();
  const status = useSessionStatus();
  // True right after sign up, until the person has set a PIN or chosen "Not now".
  const pinOffered = usePinStore((state) => state.pinOffered);

  // Lock the app when it comes back after longer than the person chose in Settings.
  useAutoLock();

  const navigationTheme = useMemo<Theme>(
    () => ({
      dark: scheme === 'dark',
      colors: {
        primary: colors.accent,
        background: colors.background,
        card: colors.surface,
        text: colors.textPrimary,
        border: colors.border,
        notification: colors.danger,
      },
      fonts: navigationFonts,
    }),
    [colors, scheme],
  );

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* The app is only reachable when logged in; the router sends everyone else to the first
            screen below that is available to them. When the session changes (log in, log out) the
            router moves the user by itself. The lock is not a screen here: see `LockModal`.

            Right after sign up the "Protect your trips" screen comes first, and the app follows
            when it has been dealt with. Its group is before the app's, so it is the first one
            available. */}
        <Stack.Protected guard={status === 'signedIn' && pinOffered}>
          <Stack.Screen name="protect" />
        </Stack.Protected>

        <Stack.Protected guard={status === 'signedIn' && !pinOffered}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="new-trip" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trip/[id]/index" />
          <Stack.Screen name="trip/[id]/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trip/[id]/stops/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trip/[id]/stops/[stopId]" options={{ presentation: 'modal' }} />
        </Stack.Protected>

        {/* Reachable from Settings and from the "Protect your trips" screen, so it is in a group
            of its own, after the app's. */}
        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Screen name="set-pin" options={{ presentation: 'modal' }} />
        </Stack.Protected>

        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="login" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="forgot-password" />
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
      </Stack>

      <LockModal />
    </NavigationThemeProvider>
  );
};

// What the user sees once everything is loaded: a spinner while the saved session is checked,
// then the app (or the log in screens).
const AppRoot = () => {
  const { t } = useTranslation('auth');
  const status = useSessionStatus();
  const pinStatus = usePinStatus();

  // The themed tree has rendered, so the splash screen can go away.
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  // The app must not show a single screen before it is known whether it is locked.
  return status === 'loading' || pinStatus === 'unknown' ? (
    <LoadingScreen label={t('checkingSession')} />
  ) : (
    <NavigationShell />
  );
};

const RootLayout = () => {
  // Wait for every persisted store, so no screen flashes default data before saved data loads.
  const settingsHydrated = useSettingsHydrated();
  const tripsHydrated = useTripsHydrated();
  const stopsHydrated = useStopsHydrated();
  const sessionHydrated = useSessionHydrated();
  const theme = useSettingsStore((state) => state.theme);
  const restoreSession = useSessionStore((state) => state.restore);
  const restorePin = usePinStore((state) => state.restore);

  // Check the saved session once the saved user has been read, as an offline start needs it.
  // The PIN is looked for afterwards, because checking the session can delete a PIN that has no
  // session any more. A saved PIN locks the app until the right one is entered.
  useEffect(() => {
    if (sessionHydrated) {
      void restoreSession().then(restorePin);
    }
  }, [sessionHydrated, restoreSession, restorePin]);

  if (!settingsHydrated || !tripsHydrated || !stopsHydrated || !sessionHydrated) {
    return null;
  }

  return (
    <ThemeProvider scheme={theme}>
      <AppRoot />
    </ThemeProvider>
  );
};

export default RootLayout;
