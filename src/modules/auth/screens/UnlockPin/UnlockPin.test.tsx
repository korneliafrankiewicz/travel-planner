import { act, screen, userEvent } from '@testing-library/react-native';

import { usePinStore } from '@/shared/auth/pinStore';
import { loadPinRecord, savePinRecord } from '@/shared/auth/pinStorage';
import { useSessionStore } from '@/shared/auth/sessionStore';
import { i18n } from '@/shared/i18n';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import UnlockPin from './UnlockPin';

const PIN = '123456';
const WRONG = '111111';

const signOut = jest.fn(async () => {});

type User = ReturnType<typeof userEvent.setup>;

const enter = async (user: User, pin: string) => {
  for (const digit of pin) {
    await user.press(screen.getByRole('button', { name: digit }));
  }
};

// Starts the app the way a cold start does: a PIN is saved and the app is locked.
const startLocked = async () => {
  await usePinStore.getState().restore();
  await usePinStore.getState().setPin(PIN);
  usePinStore.setState({ locked: true });
};

beforeEach(async () => {
  (jest.requireMock('expo-secure-store') as { __store: Map<string, string> }).__store.clear();
  signOut.mockClear();
  usePinStore.setState({
    status: 'unknown',
    locked: false,
    failedAttempts: 0,
    lockedUntil: 0,
    supported: false,
  });
  useSessionStore.setState({
    status: 'signedIn',
    user: { id: 'u1', name: 'Anna Nowak', email: 'anna@example.com' },
    signOut,
  });
  await i18n.changeLanguage('en');
  await startLocked();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Unlock screen', () => {
  it('asks for the PIN, with no way back', async () => {
    await renderWithProviders(<UnlockPin />);

    expect(screen.getByRole('header', { name: 'Enter your PIN' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });

  it('opens the lock when the PIN is right', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<UnlockPin />);

    await enter(user, PIN);

    expect(usePinStore.getState().locked).toBe(false);
    expect(signOut).not.toHaveBeenCalled();
  });

  it('says so, and empties the dots, when the PIN is wrong', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<UnlockPin />);

    await enter(user, WRONG);

    expect(await screen.findByText('Wrong PIN')).toBeVisible();
    expect(screen.getByLabelText('0 of 6 digits entered')).toBeVisible();
    expect(usePinStore.getState().locked).toBe(true);
  });

  it('lets the user try again right away after one wrong PIN', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<UnlockPin />);

    await enter(user, WRONG);
    await screen.findByText('Wrong PIN');
    await enter(user, PIN);

    expect(usePinStore.getState().locked).toBe(false);
  });

  it('removes the message as soon as the user starts a new try', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<UnlockPin />);
    await enter(user, WRONG);
    await screen.findByText('Wrong PIN');

    await user.press(screen.getByRole('button', { name: '1' }));

    expect(screen.queryByText('Wrong PIN')).toBeNull();
  });

  it('warns how many attempts are left from the fourth wrong PIN', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<UnlockPin />);

    for (let attempt = 1; attempt <= 3; attempt++) {
      await enter(user, WRONG);
      await screen.findByText('Wrong PIN');
    }
    await enter(user, WRONG);

    expect(
      await screen.findByText('Wrong PIN. 6 attempts left before you are logged out.'),
    ).toBeVisible();
  });

  it('makes the user wait after the fifth wrong PIN, with the keypad locked', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<UnlockPin />);

    for (let attempt = 1; attempt <= 5; attempt++) {
      await enter(user, WRONG);
      await screen.findByText(attempt < 5 ? /Wrong PIN/ : /Too many wrong attempts/);
    }

    expect(screen.getByText('Too many wrong attempts. Try again in 0:30.')).toBeVisible();
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled();
    // Even the right PIN cannot be entered during the wait.
    await enter(user, PIN);
    expect(usePinStore.getState().locked).toBe(true);
  });

  it('counts the wait down and opens the keypad again when it is over', async () => {
    jest.useFakeTimers({ advanceTimers: true });
    try {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await renderWithProviders(<UnlockPin />);
      for (let attempt = 1; attempt <= 5; attempt++) {
        await enter(user, WRONG);
        await screen.findByText(attempt < 5 ? /Wrong PIN/ : /Too many wrong attempts/);
      }

      // The screen ticks once a second, so the clock moves a second at a time, as it does for real.
      const tick = async (seconds: number) => {
        for (let second = 0; second < seconds; second++) {
          await act(async () => {
            jest.advanceTimersByTime(1000);
          });
        }
      };

      await tick(10);
      expect(screen.getByText('Too many wrong attempts. Try again in 0:20.')).toBeVisible();

      await tick(21);
      expect(screen.queryByText(/Too many wrong attempts/)).toBeNull();
      expect(screen.getByRole('button', { name: '1' })).toBeEnabled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('still makes the user wait when the app was closed during the wait', async () => {
    const record = await loadPinRecord();
    await savePinRecord({
      ...(record as NonNullable<typeof record>),
      failedAttempts: 5,
      lockedUntil: Date.now() + 120_000,
    });
    await usePinStore.getState().restore();

    await renderWithProviders(<UnlockPin />);

    expect(screen.getByText(/Too many wrong attempts. Try again in (1:5\d|2:00)\./)).toBeVisible();
    expect(screen.getByRole('button', { name: '1' })).toBeDisabled();
  });

  it('logs the user out on the last allowed guess', async () => {
    const user = userEvent.setup();
    const record = await loadPinRecord();
    await savePinRecord({ ...(record as NonNullable<typeof record>), failedAttempts: 9 });
    await usePinStore.getState().restore();
    await renderWithProviders(<UnlockPin />);

    await enter(user, WRONG);

    await screen.findByRole('header', { name: 'Enter your PIN' });
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('logs the user out when the PIN can no longer be read', async () => {
    const user = userEvent.setup();
    (jest.requireMock('expo-secure-store') as { __store: Map<string, string> }).__store.clear();
    await renderWithProviders(<UnlockPin />);

    await enter(user, PIN);

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(usePinStore.getState().locked).toBe(true);
  });

  describe('"Forgot your PIN?"', () => {
    it('asks first, and logs out only when confirmed', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<UnlockPin />);

      await user.press(screen.getByRole('link', { name: 'Forgot your PIN?' }));
      expect(screen.getByRole('header', { name: 'Log out?' })).toBeVisible();
      expect(signOut).not.toHaveBeenCalled();

      await user.press(screen.getByRole('button', { name: 'Log out' }));

      expect(signOut).toHaveBeenCalledTimes(1);
    });

    it('does nothing when cancelled', async () => {
      const user = userEvent.setup();
      await renderWithProviders(<UnlockPin />);

      await user.press(screen.getByRole('link', { name: 'Forgot your PIN?' }));
      await user.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(signOut).not.toHaveBeenCalled();
    });
  });

  it('is in Polish when the language is Polish', async () => {
    await renderWithProviders(<UnlockPin />, { language: 'pl' });

    expect(screen.getByRole('header', { name: 'Wpisz PIN' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Nie pamiętasz PIN-u?' })).toBeVisible();
  });

  it('renders in the dark theme', async () => {
    await renderWithProviders(<UnlockPin />, { scheme: 'dark' });

    expect(screen.getByRole('header', { name: 'Enter your PIN' })).toBeVisible();
  });
});
