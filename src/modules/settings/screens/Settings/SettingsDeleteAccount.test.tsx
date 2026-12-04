import { act, screen, userEvent } from '@testing-library/react-native';

import { useStopsStore } from '@/modules/trips/store/stopsStore';
import { useTripsStore } from '@/modules/trips/store/tripsStore';
import { AuthError } from '@/shared/auth/types';
import { i18n } from '@/shared/i18n';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import Settings from './Settings';
import { deleteAccount, mockPush, resetSettingsTestState } from './settingsTestHelpers';
import { useSettingsStore } from './store/settingsStore';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

beforeEach(resetSettingsTestState);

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
