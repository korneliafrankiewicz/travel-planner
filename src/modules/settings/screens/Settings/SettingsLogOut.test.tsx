import { screen, userEvent } from '@testing-library/react-native';

import { i18n } from '@/shared/i18n';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import Settings from './Settings';
import { mockPush, resetSettingsTestState, signOut } from './settingsTestHelpers';
import { useSettingsStore } from './store/settingsStore';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

beforeEach(resetSettingsTestState);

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
