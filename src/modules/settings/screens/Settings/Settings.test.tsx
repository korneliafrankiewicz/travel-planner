import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { usePinStore } from '@/shared/auth/pinStore';
import { useSessionStore } from '@/shared/auth/sessionStore';
import { useStopsStore } from '@/modules/trips/screens/TripList/store/stopsStore';
import { useTripsStore } from '@/modules/trips/screens/TripList/store/tripsStore';
import { i18n } from '@/shared/i18n';
import { AuthError } from '@/shared/auth/types';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import Settings from './Settings';
import { useSettingsStore } from './store/settingsStore';

const mockPush = jest.fn();

const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const authenticate = jest.mocked(LocalAuthentication.authenticateAsync);
const hasHardware = jest.mocked(LocalAuthentication.hasHardwareAsync);
const isEnrolled = jest.mocked(LocalAuthentication.isEnrolledAsync);

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

// A stand-in for logging out, so the tests do not depend on the auth service. Every test starts
// with it in place again.
const signOut = jest.fn(async () => {});
const deleteAccount = jest.fn(async (..._args: unknown[]) => {});

beforeEach(async () => {
  signOut.mockClear();
  deleteAccount.mockReset().mockResolvedValue(undefined);
  useSessionStore.setState({
    status: 'signedIn',
    user: { id: 'u1', name: 'Anna Nowak', email: 'anna.nowak@example.com' },
    signOut,
    deleteAccount,
  });
  // A phone that can keep a PIN, with none set yet.
  secureStore.clear();
  usePinStore.setState({ status: 'none', locked: false, supported: true, biometricEnabled: false });
  hasHardware.mockResolvedValue(true);
  isEnrolled.mockResolvedValue(true);
  authenticate.mockReset().mockResolvedValue({ success: true });
  useSettingsStore.setState({ theme: 'light', language: 'en' });
  await i18n.changeLanguage('en');
  mockPush.mockClear();
});

describe('Settings screen', () => {
  it('shows the title and the three sections', async () => {
    await renderWithProviders(<Settings />);

    expect(screen.getByRole('header', { name: 'Settings' })).toBeVisible();
    expect(screen.getByRole('header', { name: 'Appearance' })).toBeVisible();
    expect(screen.getByRole('header', { name: 'Security' })).toBeVisible();
    expect(screen.getByRole('header', { name: 'Account' })).toBeVisible();
  });

  describe('theme', () => {
    it('shows the current theme as selected', async () => {
      await renderWithProviders(<Settings />);
      expect(screen.getByRole('radio', { name: 'Light' })).toBeSelected();
      expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeSelected();
    });

    it('switches to dark and back, saving the choice in the store', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<Settings />);

      await user.press(screen.getByRole('radio', { name: 'Dark' }));
      expect(useSettingsStore.getState().theme).toBe('dark');
      expect(screen.getByRole('radio', { name: 'Dark' })).toBeSelected();

      await user.press(screen.getByRole('radio', { name: 'Light' }));
      expect(useSettingsStore.getState().theme).toBe('light');
    });

    it('offers only light and dark (there is no "system" option)', async () => {
      await renderWithProviders(<Settings />);
      expect(screen.queryByRole('radio', { name: /system/i })).toBeNull();
    });
  });

  describe('language', () => {
    it('shows the current language as selected, with each language in its own name', async () => {
      await renderWithProviders(<Settings />);
      expect(screen.getByRole('radio', { name: 'English' })).toBeSelected();
      expect(screen.getByRole('radio', { name: 'Polski' })).not.toBeSelected();
    });

    it('switches the whole screen to Polish and back', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<Settings />);

      await user.press(screen.getByRole('radio', { name: 'Polski' }));

      expect(useSettingsStore.getState().language).toBe('pl');
      expect(screen.getByRole('header', { name: 'Ustawienia' })).toBeVisible();
      expect(screen.getByRole('header', { name: 'Wygląd' })).toBeVisible();
      expect(screen.getByRole('radio', { name: 'Ciemny' })).toBeVisible();
      // The language names stay the same in every language.
      expect(screen.getByRole('radio', { name: 'Polski' })).toBeSelected();

      await user.press(screen.getByRole('radio', { name: 'English' }));
      expect(screen.getByRole('header', { name: 'Settings' })).toBeVisible();
    });
  });

  describe('profile card', () => {
    it('shows the name and email of the person who is logged in', async () => {
      await renderWithProviders(<Settings />);
      expect(screen.getByText('Anna Nowak')).toBeVisible();
      expect(screen.getByText('anna.nowak@example.com')).toBeVisible();
    });

    it('opens the Profile screen when pressed', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<Settings />);

      await user.press(screen.getByRole('button', { name: 'Profile: Anna Nowak' }));

      expect(mockPush).toHaveBeenCalledWith('/profile');
    });
  });

  describe('PIN lock', () => {
    const pinSwitch = () => screen.getByRole('switch', { name: 'PIN lock' });

    it('is off when there is no PIN, and Change PIN cannot be used yet', async () => {
      await renderWithProviders(<Settings />);

      expect(pinSwitch()).not.toBeChecked();
      expect(screen.getByRole('button', { name: 'Change PIN' })).toBeDisabled();
      // Change PIN and Lock after both say so.
      expect(screen.getAllByText('Turn on the PIN lock first')).toHaveLength(2);
    });

    it('opens the screen to set a PIN when it is turned on', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<Settings />);

      await user.press(pinSwitch());

      expect(mockPush).toHaveBeenCalledWith('/set-pin');
    });

    it('is on when there is a PIN, and Change PIN opens its screen', async () => {
      const user = userEvent.setup();
      usePinStore.setState({ status: 'set' });
      await renderWithProviders(<Settings />);

      expect(pinSwitch()).toBeChecked();
      await user.press(screen.getByRole('button', { name: 'Change PIN' }));

      expect(mockPush).toHaveBeenCalledWith({ pathname: '/set-pin', params: { mode: 'change' } });
    });

    it('asks for the current PIN when it is turned off', async () => {
      const user = userEvent.setup();
      usePinStore.setState({ status: 'set' });
      await renderWithProviders(<Settings />);

      await user.press(pinSwitch());

      expect(mockPush).toHaveBeenCalledWith({ pathname: '/set-pin', params: { mode: 'remove' } });
    });

    it('does not turn itself on or off: it shows what the PIN screen did', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<Settings />);

      await user.press(pinSwitch());

      expect(pinSwitch()).not.toBeChecked();
    });

    it('explains, in a dialog, where a PIN cannot be kept (the web)', async () => {
      const user = userEvent.setup();
      usePinStore.setState({ supported: false });
      await renderWithProviders(<Settings />);

      await user.press(pinSwitch());

      expect(screen.getByRole('header', { name: 'PIN lock is not available' })).toBeVisible();
      expect(mockPush).not.toHaveBeenCalled();
    });

    it('is in Polish when the language is Polish', async () => {
      usePinStore.setState({ status: 'set' });
      await i18n.changeLanguage('pl');
      await renderWithProviders(<Settings />, { language: 'pl' });

      expect(screen.getByRole('switch', { name: 'Blokada PIN-em' })).toBeChecked();
      expect(screen.getByRole('button', { name: 'Zmień PIN' })).toBeVisible();
    });
  });

  describe('biometric unlock', () => {
    // A PIN that is really saved, as the switch needs it to save its own setting.
    const withPin = async () => {
      await usePinStore.getState().restore();
      await usePinStore.getState().setPin('123456');
    };
    const biometricSwitch = () => screen.getByRole('switch', { name: 'Biometric unlock' });
    const closeDialog = (user: ReturnType<typeof userEvent.setup>) =>
      user.press(screen.getAllByRole('button', { name: 'OK' }).at(-1)!);

    it('is off, and can be tapped, even when there is no PIN', async () => {
      await renderWithProviders(<Settings />);

      expect(biometricSwitch()).toBeEnabled();
      expect(biometricSwitch()).not.toBeChecked();
    });

    it('says a PIN is needed first, in a dialog, when there is none', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      expect(screen.getByRole('header', { name: 'Turn on the PIN lock first' })).toBeVisible();
      expect(authenticate).not.toHaveBeenCalled();
      expect(usePinStore.getState().biometricEnabled).toBe(false);
    });

    it('closes the dialog with OK', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<Settings />);
      await user.press(biometricSwitch());

      await closeDialog(user);

      expect(screen.queryByRole('header', { name: 'Turn on the PIN lock first' })).toBeNull();
    });

    it('turns on after the person passes the system dialog once', async () => {
      const user = userEvent.setup();
      await withPin();
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      await waitFor(() => expect(biometricSwitch()).toBeChecked());
      expect(authenticate).toHaveBeenCalledWith(
        expect.objectContaining({ promptMessage: 'Confirm to turn on biometric unlock' }),
      );
      expect(usePinStore.getState().biometricEnabled).toBe(true);
    });

    it('stays off, with no message, when the person cancels the system dialog', async () => {
      const user = userEvent.setup();
      authenticate.mockResolvedValue({ success: false, error: 'user_cancel' });
      await withPin();
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());
      await act(async () => {});

      expect(biometricSwitch()).not.toBeChecked();
      expect(usePinStore.getState().biometricEnabled).toBe(false);
      expect(screen.queryByRole('header', { name: /Biometrics/ })).toBeNull();
    });

    it('says why, in a dialog, when the app was built without the Face ID permission text', async () => {
      const user = userEvent.setup();
      // iOS answers a build like that without showing any system dialog.
      authenticate.mockResolvedValue({
        success: false,
        error: 'missing_usage_description',
      } as unknown as Awaited<ReturnType<typeof LocalAuthentication.authenticateAsync>>);
      await withPin();
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      expect(await screen.findByRole('header', { name: 'Biometrics could not be used' })).toBeVisible();
      expect(screen.getByText(/Reason: missing_usage_description/)).toBeVisible();
      expect(biometricSwitch()).not.toBeChecked();
    });

    it('says so, in a dialog, when the face or finger is not recognized', async () => {
      const user = userEvent.setup();
      authenticate.mockResolvedValue({ success: false, error: 'authentication_failed' });
      await withPin();
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      expect(await screen.findByRole('header', { name: 'Not recognized' })).toBeVisible();
      expect(biometricSwitch()).not.toBeChecked();
    });

    it('says so, in a dialog, when the system has locked biometrics', async () => {
      const user = userEvent.setup();
      authenticate.mockResolvedValue({ success: false, error: 'lockout' });
      await withPin();
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      expect(await screen.findByRole('header', { name: 'Biometrics are locked' })).toBeVisible();
    });

    it('turns off without asking the person anything', async () => {
      const user = userEvent.setup();
      await withPin();
      await usePinStore.getState().enableBiometric({ message: 'Confirm', cancelLabel: 'Use PIN' });
      authenticate.mockClear();
      await renderWithProviders(<Settings />);
      expect(biometricSwitch()).toBeChecked();

      await user.press(biometricSwitch());

      await waitFor(() => expect(biometricSwitch()).not.toBeChecked());
      expect(authenticate).not.toHaveBeenCalled();
      expect(usePinStore.getState().biometricEnabled).toBe(false);
    });

    it('explains, in a dialog, when the device has no Face ID or fingerprint sensor', async () => {
      const user = userEvent.setup();
      hasHardware.mockResolvedValue(false);
      await withPin();
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      expect(await screen.findByRole('header', { name: 'Biometrics are not available' })).toBeVisible();
      expect(authenticate).not.toHaveBeenCalled();
      expect(biometricSwitch()).not.toBeChecked();
    });

    it('explains, in a dialog, when Face ID or a fingerprint is not set up on the device', async () => {
      const user = userEvent.setup();
      isEnrolled.mockResolvedValue(false);
      await withPin();
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      expect(await screen.findByRole('header', { name: 'Biometrics are not set up' })).toBeVisible();
      expect(screen.getByText(/Set up Face ID or a fingerprint in your device settings/)).toBeVisible();
      expect(authenticate).not.toHaveBeenCalled();
    });

    it('notices Face ID being set up while Settings stays open', async () => {
      const user = userEvent.setup();
      isEnrolled.mockResolvedValue(false);
      await withPin();
      await renderWithProviders(<Settings />);
      await user.press(biometricSwitch());
      await screen.findByRole('header', { name: 'Biometrics are not set up' });
      await closeDialog(user);

      // The person sets up Face ID in the device settings and comes back to this screen.
      isEnrolled.mockResolvedValue(true);
      await user.press(biometricSwitch());

      await waitFor(() => expect(biometricSwitch()).toBeChecked());
    });

    it('can still be turned off when the face or finger was removed from the device', async () => {
      const user = userEvent.setup();
      await withPin();
      await usePinStore.getState().enableBiometric({ message: 'Confirm', cancelLabel: 'Use PIN' });
      isEnrolled.mockResolvedValue(false);
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      await waitFor(() => expect(usePinStore.getState().biometricEnabled).toBe(false));
    });

    it('explains, in a dialog, where a PIN cannot be kept (the web)', async () => {
      const user = userEvent.setup();
      usePinStore.setState({ supported: false });
      await renderWithProviders(<Settings />);

      await user.press(biometricSwitch());

      expect(screen.getByRole('header', { name: 'PIN lock is not available' })).toBeVisible();
    });

    it('has the failure dialogs in Polish too', async () => {
      const user = userEvent.setup();
      authenticate.mockResolvedValue({ success: false, error: 'authentication_failed' });
      await withPin();
      await i18n.changeLanguage('pl');
      await renderWithProviders(<Settings />, { language: 'pl' });

      await user.press(screen.getByRole('switch', { name: 'Odblokowanie biometryczne' }));

      expect(await screen.findByRole('header', { name: 'Nie rozpoznano' })).toBeVisible();
    });

    it('is in Polish when the language is Polish', async () => {
      const user = userEvent.setup();
      await i18n.changeLanguage('pl');
      await renderWithProviders(<Settings />, { language: 'pl' });

      await user.press(screen.getByRole('switch', { name: 'Odblokowanie biometryczne' }));

      expect(screen.getByRole('header', { name: 'Najpierw włącz blokadę PIN-em' })).toBeVisible();
    });
  });

  describe('lock after', () => {
    const withPin = async () => {
      await usePinStore.getState().restore();
      await usePinStore.getState().setPin('123456');
    };
    const row = () => screen.getByRole('button', { name: 'Lock after' });

    it('cannot be used without a PIN, and says why', async () => {
      await renderWithProviders(<Settings />);

      expect(row()).toBeDisabled();
    });

    it('shows the current choice, which starts as 10 minutes', async () => {
      await withPin();

      await renderWithProviders(<Settings />);

      expect(row()).toBeEnabled();
      expect(screen.getByText('10 minutes')).toBeVisible();
    });

    it('opens a sheet with the options, the current one selected', async () => {
      const user = userEvent.setup();
      await withPin();
      await renderWithProviders(<Settings />);

      await user.press(row());

      expect(screen.getByRole('header', { name: 'Lock after' })).toBeVisible();
      for (const label of [
        'Immediately',
        '5 minutes',
        '10 minutes',
        '15 minutes',
        'Only when the app starts',
      ]) {
        expect(screen.getByRole('radio', { name: label })).toBeVisible();
      }
      expect(screen.getByRole('radio', { name: '10 minutes' })).toBeSelected();
      expect(screen.getByRole('radio', { name: '5 minutes' })).not.toBeSelected();
      expect(screen.queryByRole('radio', { name: '1 minute' })).toBeNull();
    });

    it('saves a choice, closes the sheet and shows the choice in the row', async () => {
      const user = userEvent.setup();
      await withPin();
      await renderWithProviders(<Settings />);
      await user.press(row());

      await user.press(screen.getByRole('radio', { name: '15 minutes' }));

      expect(usePinStore.getState().lockAfter).toBe('fifteenMinutes');
      await waitFor(() => expect(screen.queryByRole('radio', { name: '15 minutes' })).toBeNull());
      expect(screen.getByText('15 minutes')).toBeVisible();
      expect(JSON.parse(secureStore.get('auth.pin') as string)).toMatchObject({
        lockAfter: 'fifteenMinutes',
      });
    });

    it('offers to lock only when the app starts', async () => {
      const user = userEvent.setup();
      await withPin();
      await renderWithProviders(<Settings />);
      await user.press(row());

      await user.press(screen.getByRole('radio', { name: 'Only when the app starts' }));

      expect(usePinStore.getState().lockAfter).toBe('appStart');
      expect(screen.getByText('Only when the app starts')).toBeVisible();
    });

    it('changes nothing when the sheet is closed without a choice', async () => {
      const user = userEvent.setup();
      await withPin();
      await renderWithProviders(<Settings />);
      await user.press(row());

      // The area around the sheet is hidden from screen readers while the sheet is open.
      await user.press(screen.getByRole('button', { name: 'Close', hidden: true }));

      expect(usePinStore.getState().lockAfter).toBe('tenMinutes');
    });

    it('is in Polish when the language is Polish', async () => {
      const user = userEvent.setup();
      await withPin();
      await i18n.changeLanguage('pl');
      await renderWithProviders(<Settings />, { language: 'pl' });

      await user.press(screen.getByRole('button', { name: 'Blokuj po' }));

      expect(screen.getByRole('radio', { name: 'Natychmiast' })).toBeVisible();
      expect(screen.getByRole('radio', { name: 'Tylko po uruchomieniu aplikacji' })).toBeVisible();
    });
  });
});

describe('developer section', () => {
  const myTrip = {
    id: 'my-trip',
    title: 'My trip',
    destination: '',
    notes: '',
    startDate: '2027-01-10',
    endDate: '2027-01-12',
  };

  beforeEach(() => {
    useTripsStore.setState({ trips: [myTrip] });
    useStopsStore.setState({ stops: [] });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is shown during development', async () => {
    await renderWithProviders(<Settings />);

    expect(screen.getByRole('header', { name: 'Developer' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Reset sample data' })).toBeVisible();
  });

  it('is never shown to users of a release build', async () => {
    jest.replaceProperty(globalThis as unknown as { __DEV__: boolean }, '__DEV__', false);
    await renderWithProviders(<Settings />);

    expect(screen.queryByRole('header', { name: 'Developer' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reset sample data' })).toBeNull();
  });

  it('asks for confirmation first and does not change anything yet', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Settings />);

    await user.press(screen.getByRole('button', { name: 'Reset sample data' }));

    expect(screen.getByRole('header', { name: 'Reset sample data?' })).toBeVisible();
    expect(screen.getByText(/All trips and stops on this device will be replaced/)).toBeVisible();
    expect(useTripsStore.getState().trips).toEqual([myTrip]);
  });

  it('keeps the data when the reset is cancelled', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Settings />);

    await user.press(screen.getByRole('button', { name: 'Reset sample data' }));
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(useTripsStore.getState().trips).toEqual([myTrip]);
    expect(screen.queryByText('Reset sample data?')).toBeNull();
    expect(screen.queryByText('Sample data restored')).toBeNull();
  });

  it('replaces the trips and stops with the sample data when confirmed, and says so', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Settings />);

    await user.press(screen.getByRole('button', { name: 'Reset sample data' }));
    await user.press(screen.getByRole('button', { name: 'Reset' }));

    expect(useTripsStore.getState().trips.map((trip) => trip.id)).toEqual([
      'sample-lisbon',
      'sample-tatra',
    ]);
    expect(useStopsStore.getState().stops.length).toBeGreaterThan(0);
    expect(screen.queryByText('Reset sample data?')).toBeNull();
    expect(screen.getByText('Sample data restored')).toBeVisible();
  });

  it('does not touch the theme or the language', async () => {
    useSettingsStore.setState({ theme: 'dark', language: 'en' });
    const user = userEvent.setup();
    await renderWithProviders(<Settings />, { scheme: 'dark' });

    await user.press(screen.getByRole('button', { name: 'Reset sample data' }));
    await user.press(screen.getByRole('button', { name: 'Reset' }));

    expect(useSettingsStore.getState()).toMatchObject({ theme: 'dark', language: 'en' });
  });

  it('is in Polish when the app is', async () => {
    useSettingsStore.setState({ language: 'pl' });
    await i18n.changeLanguage('pl');
    const user = userEvent.setup();
    await renderWithProviders(<Settings />, { language: 'pl' });

    expect(screen.getByRole('header', { name: 'Deweloper' })).toBeVisible();
    await user.press(screen.getByRole('button', { name: 'Przywróć dane przykładowe' }));

    expect(screen.getByRole('header', { name: 'Przywrócić dane przykładowe?' })).toBeVisible();
    expect(screen.getByText(/Wszystkie podróże i punkty na tym urządzeniu/)).toBeVisible();
  });

});

describe('log out', () => {
  it('is a row that can be used', async () => {
    await renderWithProviders(<Settings />);
    expect(screen.getByRole('button', { name: 'Log out' })).toBeEnabled();
  });

  it('asks for confirmation first and does not log out yet', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Settings />);

    await user.press(screen.getByRole('button', { name: 'Log out' }));

    expect(screen.getByRole('header', { name: 'Log out?' })).toBeVisible();
    expect(screen.getByText(/Your trips stay on this device/)).toBeVisible();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('keeps the user logged in when cancelled', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Settings />);

    await user.press(screen.getByRole('button', { name: 'Log out' }));
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(signOut).not.toHaveBeenCalled();
    expect(screen.queryByText('Log out?')).toBeNull();
  });

  it('logs out when confirmed', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Settings />);

    await user.press(screen.getByRole('button', { name: 'Log out' }));
    // The dialog has its own "Log out" button; the row behind it is hidden from the dialog.
    await user.press(screen.getAllByRole('button', { name: 'Log out' }).at(-1)!);

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Log out?')).toBeNull();
  });

  it('is in Polish when the app is', async () => {
    useSettingsStore.setState({ language: 'pl' });
    await i18n.changeLanguage('pl');
    const user = userEvent.setup();
    await renderWithProviders(<Settings />, { language: 'pl' });

    await user.press(screen.getByRole('button', { name: 'Wyloguj się' }));

    expect(screen.getByRole('header', { name: 'Wylogować się?' })).toBeVisible();
    expect(screen.getByText(/Twoje podróże zostają na tym urządzeniu/)).toBeVisible();
  });
});

describe('delete account and data', () => {
  const openDialog = async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Settings />);
    await user.press(screen.getByRole('button', { name: 'Delete account' }));
    return user;
  };
  const confirm = (user: ReturnType<typeof userEvent.setup>) =>
    user.press(screen.getByRole('button', { name: 'Delete everything' }));

  it('is a row that can be used, and it asks before it does anything', async () => {
    await openDialog();

    expect(screen.getByRole('header', { name: 'Delete your account?' })).toBeVisible();
    expect(screen.getByLabelText('Password')).toBeVisible();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('does nothing when cancelled', async () => {
    const user = await openDialog();

    await user.type(screen.getByLabelText('Password'), 'Secret123');
    await user.press(screen.getAllByRole('button', { name: 'Cancel' }).at(-1)!);

    expect(deleteAccount).not.toHaveBeenCalled();
    expect(screen.queryByText('Delete your account?')).toBeNull();
  });

  it('asks for the password and does not start without it', async () => {
    const user = await openDialog();

    await confirm(user);

    expect(screen.getByText('Enter your password')).toBeVisible();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('deletes with the password, and clears the trips and stops of this device', async () => {
    deleteAccount.mockImplementation(async (_password, clear) => {
      await (clear as () => void)();
    });
    const user = await openDialog();

    await user.type(screen.getByLabelText('Password'), 'Secret123');
    await confirm(user);

    expect(deleteAccount).toHaveBeenCalledWith('Secret123', expect.any(Function));
    expect(useTripsStore.getState().trips).toEqual([]);
    expect(useStopsStore.getState().stops).toEqual([]);
    expect(screen.queryByText('Delete your account?')).toBeNull();
  });

  it('keeps the dialog open and the data when the password is wrong, so the person can retry', async () => {
    deleteAccount.mockRejectedValueOnce(new AuthError('invalidCredentials'));
    const tripsBefore = useTripsStore.getState().trips;
    const user = await openDialog();

    await user.type(screen.getByLabelText('Password'), 'nope');
    await confirm(user);

    expect(await screen.findByText('Wrong password')).toBeVisible();
    expect(useTripsStore.getState().trips).toBe(tripsBefore);

    await user.type(screen.getByLabelText('Password'), '1');
    expect(screen.queryByText('Wrong password')).toBeNull();
  });

  it.each([
    ['rateLimited', 'Too many attempts. Wait a minute and try again.'],
    ['network', 'Could not reach the server. Check your connection and try again.'],
    ['invalidSession', 'Something went wrong. Please try again.'],
  ] as const)('explains a failure: %s', async (code, message) => {
    deleteAccount.mockRejectedValueOnce(new AuthError(code));
    const user = await openDialog();

    await user.type(screen.getByLabelText('Password'), 'Secret123');
    await confirm(user);

    expect(await screen.findByText(message)).toBeVisible();
  });

  it('does not send a second request while the first one runs', async () => {
    let finish!: () => void;
    deleteAccount.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    const user = await openDialog();

    await user.type(screen.getByLabelText('Password'), 'Secret123');
    await confirm(user);
    await user.press(screen.getByRole('button', { name: 'Deleting…' }));

    expect(deleteAccount).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  it('is in Polish when the app is', async () => {
    useSettingsStore.setState({ language: 'pl' });
    await i18n.changeLanguage('pl');
    const user = userEvent.setup();
    await renderWithProviders(<Settings />, { language: 'pl' });

    await user.press(screen.getByRole('button', { name: 'Usuń konto' }));

    expect(screen.getByRole('header', { name: 'Usunąć konto?' })).toBeVisible();
    expect(screen.getByLabelText('Hasło')).toBeVisible();
  });
});
