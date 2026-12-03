import { act, screen } from '@testing-library/react-native';

import { usePinStore } from '@/shared/auth/pinStore';
import { useSessionStore } from '@/shared/auth/sessionStore';
import { i18n } from '@/shared/i18n';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import { LockModal } from './LockModal';

const heading = () => screen.queryByRole('header', { name: 'Enter your PIN' });

beforeEach(async () => {
  (jest.requireMock('expo-secure-store') as { __store: Map<string, string> }).__store.clear();
  useSessionStore.setState({
    status: 'signedIn',
    user: { id: 'u1', name: 'Anna Nowak', email: 'anna@example.com' },
  });
  usePinStore.setState({ status: 'set', locked: true, biometricEnabled: false });
  await usePinStore.getState().restore();
  await usePinStore.getState().setPin('123456');
  usePinStore.setState({ locked: true });
  await i18n.changeLanguage('en');
});

describe('LockModal', () => {
  it('shows the Unlock screen while the app is locked', async () => {
    await renderWithProviders(<LockModal />);

    expect(heading()).toBeVisible();
  });

  it('shows nothing when the app is not locked', async () => {
    usePinStore.setState({ locked: false });

    await renderWithProviders(<LockModal />);

    expect(heading()).toBeNull();
  });

  it('shows nothing when nobody is logged in, even if a lock is left over', async () => {
    useSessionStore.setState({ status: 'signedOut', user: null });

    await renderWithProviders(<LockModal />);

    expect(heading()).toBeNull();
  });

  it('appears when the app locks while it is open, and goes when it is unlocked', async () => {
    usePinStore.setState({ locked: false });
    await renderWithProviders(<LockModal />);
    expect(heading()).toBeNull();

    await act(async () => {
      usePinStore.setState({ locked: true });
    });
    expect(heading()).toBeVisible();

    await act(async () => {
      usePinStore.setState({ locked: false });
    });
    expect(heading()).toBeNull();
  });

  it('does not show the screen below it a way to close the lock', async () => {
    await renderWithProviders(<LockModal />);

    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });
});
