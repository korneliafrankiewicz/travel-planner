import { screen, userEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import { usePinStore } from '@/shared/auth/pinStore';
import { loadPinRecord } from '@/shared/auth/pinStorage';
import { useSessionStore } from '@/shared/auth/sessionStore';
import { i18n } from '@/shared/i18n';
import { resetRouter, router, setParams } from '@/test-utils/expoRouterMock';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import SetPin from './SetPin';

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expoRouterMock').expoRouterModule);

const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;

const OLD = '123456';
const NEW = '654321';
const WRONG = '111111';

const signOut = jest.fn(async () => {});

type User = ReturnType<typeof userEvent.setup>;

const enter = async (user: User, pin: string) => {
  for (const digit of pin) {
    await user.press(screen.getByRole('button', { name: digit }));
  }
};

const heading = (name: string) => screen.findByRole('header', { name });

// The app as it is when the user opens Settings: logged in, and unlocked if there is a PIN.
const startWithPin = async () => {
  await usePinStore.getState().restore();
  await usePinStore.getState().setPin(OLD);
};

beforeEach(async () => {
  secureStore.clear();
  jest.clearAllMocks();
  resetRouter();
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
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('setting a PIN', () => {
  beforeEach(async () => {
    await usePinStore.getState().restore();
  });

  it('asks for the new PIN first, with a way back', async () => {
    await renderWithProviders(<SetPin />);

    expect(screen.getByRole('header', { name: 'Set a PIN' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back' })).toBeVisible();
  });

  it('asks for the PIN twice, then saves it and closes', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SetPin />);

    await enter(user, NEW);
    expect(await heading('Confirm your PIN')).toBeVisible();
    expect(screen.getByLabelText('0 of 6 digits entered')).toBeVisible();
    await enter(user, NEW);

    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(usePinStore.getState()).toMatchObject({ status: 'set', locked: false });
    expect(await loadPinRecord()).not.toBeNull();
    expect(await usePinStore.getState().verifyPin(NEW)).toEqual({ type: 'ok' });
  });

  it('starts over, and saves nothing, when the two entries differ', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SetPin />);

    await enter(user, NEW);
    await heading('Confirm your PIN');
    await enter(user, OLD);

    expect(await screen.findByText('The PINs do not match. Start again.')).toBeVisible();
    expect(screen.getByRole('header', { name: 'Set a PIN' })).toBeVisible();
    expect(router.back).not.toHaveBeenCalled();
    expect(await loadPinRecord()).toBeNull();
  });

  it('works after a mismatch', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SetPin />);
    await enter(user, NEW);
    await heading('Confirm your PIN');
    await enter(user, OLD);
    await screen.findByText('The PINs do not match. Start again.');

    await enter(user, NEW);
    await heading('Confirm your PIN');
    expect(screen.queryByText('The PINs do not match. Start again.')).toBeNull();
    await enter(user, NEW);

    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
  });

  it('says so when the PIN cannot be saved, and does not close', async () => {
    const user = userEvent.setup();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));
    await renderWithProviders(<SetPin />);

    await enter(user, NEW);
    await heading('Confirm your PIN');
    await enter(user, NEW);

    expect(await screen.findByText('The PIN could not be saved. Please try again.')).toBeVisible();
    expect(router.back).not.toHaveBeenCalled();
    expect(usePinStore.getState().status).toBe('none');
  });

  it('only says that a PIN is not available where there is no secure storage', async () => {
    const user = userEvent.setup();
    jest.mocked(SecureStore.isAvailableAsync).mockResolvedValue(false);
    await usePinStore.getState().restore();
    await renderWithProviders(<SetPin />);

    expect(screen.getByText('A PIN is not available on this device.')).toBeVisible();
    await enter(user, NEW);
    expect(screen.getByRole('header', { name: 'Set a PIN' })).toBeVisible();
    jest.mocked(SecureStore.isAvailableAsync).mockResolvedValue(true);
  });
});

describe('changing the PIN', () => {
  beforeEach(async () => {
    setParams({ mode: 'change' });
    await startWithPin();
  });

  it('asks for the current PIN first', async () => {
    await renderWithProviders(<SetPin />);

    expect(screen.getByRole('header', { name: 'Enter your current PIN' })).toBeVisible();
  });

  it('refuses a wrong current PIN and counts it as a wrong guess', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SetPin />);

    await enter(user, WRONG);

    expect(await screen.findByText('Wrong PIN')).toBeVisible();
    expect(screen.getByRole('header', { name: 'Enter your current PIN' })).toBeVisible();
    expect(usePinStore.getState().failedAttempts).toBe(1);
  });

  it('replaces the PIN: the new one works and the old one does not', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SetPin />);

    await enter(user, OLD);
    expect(await heading('Choose a new PIN')).toBeVisible();
    await enter(user, NEW);
    await heading('Confirm your PIN');
    await enter(user, NEW);

    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(await usePinStore.getState().verifyPin(OLD)).toMatchObject({ type: 'wrong' });
    expect(await usePinStore.getState().verifyPin(NEW)).toEqual({ type: 'ok' });
  });

  it('keeps the old PIN when the user does not finish', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SetPin />);

    await enter(user, OLD);
    await heading('Choose a new PIN');
    await enter(user, NEW);
    await heading('Confirm your PIN');
    await enter(user, WRONG);
    await screen.findByText('The PINs do not match. Start again.');

    expect(await usePinStore.getState().verifyPin(OLD)).toEqual({ type: 'ok' });
  });

  it('logs the user out on the last allowed wrong guess', async () => {
    const user = userEvent.setup();
    const record = (await loadPinRecord()) as NonNullable<Awaited<ReturnType<typeof loadPinRecord>>>;
    secureStore.set('auth.pin', JSON.stringify({ ...record, failedAttempts: 9 }));
    await renderWithProviders(<SetPin />);

    await enter(user, WRONG);

    await screen.findByRole('header', { name: 'Enter your current PIN' });
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});

describe('removing the PIN', () => {
  beforeEach(async () => {
    setParams({ mode: 'remove' });
    await startWithPin();
  });

  it('asks for the PIN', async () => {
    await renderWithProviders(<SetPin />);

    expect(screen.getByRole('header', { name: 'Remove your PIN' })).toBeVisible();
  });

  it('deletes the PIN and closes when it is right', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SetPin />);

    await enter(user, OLD);

    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(await loadPinRecord()).toBeNull();
    expect(usePinStore.getState().status).toBe('none');
  });

  it('keeps the PIN when it is wrong', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<SetPin />);

    await enter(user, WRONG);

    expect(await screen.findByText('Wrong PIN')).toBeVisible();
    expect(router.back).not.toHaveBeenCalled();
    expect(await loadPinRecord()).not.toBeNull();
  });
});

it('goes home when it was the only screen, so closing never fails', async () => {
  const user = userEvent.setup();
  router.canGoBack.mockReturnValue(false);
  await usePinStore.getState().restore();
  await renderWithProviders(<SetPin />);

  await enter(user, NEW);
  await heading('Confirm your PIN');
  await enter(user, NEW);

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  expect(router.back).not.toHaveBeenCalled();
});

it('treats a mode it does not know as setting a PIN', async () => {
  setParams({ mode: 'delete-everything' });
  await usePinStore.getState().restore();

  await renderWithProviders(<SetPin />);

  expect(screen.getByRole('header', { name: 'Set a PIN' })).toBeVisible();
});

it('is in Polish when the language is Polish', async () => {
  await usePinStore.getState().restore();

  await renderWithProviders(<SetPin />, { language: 'pl' });

  expect(screen.getByRole('header', { name: 'Ustaw PIN' })).toBeVisible();
});

it('renders in the dark theme', async () => {
  await usePinStore.getState().restore();

  await renderWithProviders(<SetPin />, { scheme: 'dark' });

  expect(screen.getByRole('header', { name: 'Set a PIN' })).toBeVisible();
});
