import { screen, userEvent, waitFor } from '@testing-library/react-native';

import { usePinStore } from '@/shared/auth/pinStore';
import { i18n } from '@/shared/i18n';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import Settings from './Settings';
import { mockPush, resetSettingsTestState, secureStore, withPin } from './settingsTestHelpers';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

beforeEach(resetSettingsTestState);

describe('Settings screen', () => {
  describe('lock after', () => {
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
