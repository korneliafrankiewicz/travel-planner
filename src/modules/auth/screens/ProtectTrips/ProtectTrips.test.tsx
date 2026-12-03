import { act, screen, userEvent } from '@testing-library/react-native';

import { usePinStore } from '@/shared/auth/pinStore';
import { i18n } from '@/shared/i18n';
import { resetRouter, router } from '@/test-utils/expoRouterMock';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import ProtectTrips from './ProtectTrips';

jest.mock('expo-router', () => jest.requireActual('@/test-utils/expoRouterMock').expoRouterModule);

beforeEach(async () => {
  (jest.requireMock('expo-secure-store') as { __store: Map<string, string> }).__store.clear();
  resetRouter();
  usePinStore.setState({
    status: 'unknown',
    locked: false,
    supported: false,
    pinOffered: false,
  });
  await usePinStore.getState().restore();
  usePinStore.getState().offerPin();
  await i18n.changeLanguage('en');
});

describe('Protect your trips', () => {
  it('shows the offer, with a button to set a PIN and a way to skip', async () => {
    await renderWithProviders(<ProtectTrips />);

    expect(screen.getByRole('header', { name: 'Protect your trips' })).toBeVisible();
    expect(
      screen.getByText('Set a 6-digit PIN to unlock the app when you open it.'),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Set a PIN' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Not now' })).toBeVisible();
  });

  it('opens the screen to set a PIN, and keeps the offer open while that happens', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<ProtectTrips />);

    await user.press(screen.getByRole('button', { name: 'Set a PIN' }));

    expect(router.push).toHaveBeenCalledWith('/set-pin');
    expect(usePinStore.getState().pinOffered).toBe(true);
  });

  it('ends the offer, without a PIN, when the person chooses "Not now"', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<ProtectTrips />);

    await user.press(screen.getByRole('button', { name: 'Not now' }));

    expect(usePinStore.getState().pinOffered).toBe(false);
    expect(usePinStore.getState().status).toBe('none');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('ends the offer by itself once a PIN has been set', async () => {
    await renderWithProviders(<ProtectTrips />);
    expect(usePinStore.getState().pinOffered).toBe(true);

    // The Set PIN screen finishes and closes back to this one.
    await act(async () => {
      await usePinStore.getState().setPin('123456');
    });

    expect(usePinStore.getState().pinOffered).toBe(false);
  });

  it('is in Polish when the language is Polish', async () => {
    await renderWithProviders(<ProtectTrips />, { language: 'pl' });

    expect(screen.getByRole('header', { name: 'Chroń swoje podróże' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ustaw PIN' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Nie teraz' })).toBeVisible();
  });

  it('renders in the dark theme', async () => {
    await renderWithProviders(<ProtectTrips />, { scheme: 'dark' });

    expect(screen.getByRole('header', { name: 'Protect your trips' })).toBeVisible();
  });
});
