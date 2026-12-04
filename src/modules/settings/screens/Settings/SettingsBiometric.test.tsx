import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';

import { usePinStore } from '@/shared/auth/pinStore';
import { i18n } from '@/shared/i18n';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import Settings from './Settings';
import {
  authenticate,
  hasHardware,
  isEnrolled,
  mockPush,
  resetSettingsTestState,
  withPin,
} from './settingsTestHelpers';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

beforeEach(resetSettingsTestState);

describe('Settings screen', () => {
  describe('biometric unlock', () => {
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
});
