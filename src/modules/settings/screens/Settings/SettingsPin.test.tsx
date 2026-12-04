import { screen, userEvent } from '@testing-library/react-native';

import { usePinStore } from '@/shared/auth/pinStore';
import { i18n } from '@/shared/i18n';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import Settings from './Settings';
import { mockPush, resetSettingsTestState } from './settingsTestHelpers';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

beforeEach(resetSettingsTestState);

describe('Settings screen', () => {
  describe('PIN lock', () => {
    const pinSwitch = () => screen.getByRole('switch', { name: 'PIN lock' });

    it('is off when there is no PIN, and Change PIN cannot be used yet', async () => {
      await renderWithProviders(<Settings />);

      expect(pinSwitch()).not.toBeChecked();
      expect(screen.getByRole('button', { name: 'Change PIN' })).toBeDisabled();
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
});
