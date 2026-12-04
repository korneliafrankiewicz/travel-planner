import { Stack, ThemeProvider as NavigationThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useSettingsHydrated,
  useSettingsStore,
} from '@/modules/settings/screens/Settings/store/settingsStore';
import { useSyncTriggers } from '@/modules/trips/sync/useSyncTriggers';
import { useStopsHydrated } from '@/modules/trips/store/stopsStore';
import { useTripsHydrated } from '@/modules/trips/store/tripsStore';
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

// Keep the splash screen until persisted stores load, so the wrong theme, language or data never flashes.
SplashScreen.preventAutoHideAsync();

const NavigationShell = () => {
  const { colors, scheme } = useTheme();
  const status = useSessionStatus();
  const pinOffered = usePinStore((state) => state.pinOffered);

  useAutoLock();
  useSyncTriggers(status === 'signedIn');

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
        {/* The "protect" group is before the app's, so it is the first one available right after sign up. */}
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

const AppRoot = () => {
  const { t } = useTranslation('auth');
  const status = useSessionStatus();
  const pinStatus = usePinStatus();

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  // The app must not show a screen before it is known whether it is locked.
  return status === 'loading' || pinStatus === 'unknown' ? (
    <LoadingScreen label={t('checkingSession')} />
  ) : (
    <NavigationShell />
  );
};

const RootLayout = () => {
  const settingsHydrated = useSettingsHydrated();
  const tripsHydrated = useTripsHydrated();
  const stopsHydrated = useStopsHydrated();
  const sessionHydrated = useSessionHydrated();
  const theme = useSettingsStore((state) => state.theme);
  const restoreSession = useSessionStore((state) => state.restore);
  const restorePin = usePinStore((state) => state.restore);

  // The PIN is looked for after the session check, which can delete a PIN that has no session.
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
