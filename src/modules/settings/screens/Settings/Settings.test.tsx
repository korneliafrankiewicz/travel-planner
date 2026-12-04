import { screen, userEvent } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';

import Settings from './Settings';
import { mockPush, resetSettingsTestState } from './settingsTestHelpers';
import { useSettingsStore } from './store/settingsStore';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

beforeEach(resetSettingsTestState);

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

});
