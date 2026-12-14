import { act, screen, userEvent } from '@testing-library/react-native';

import { renderWithProviders } from '@/test-utils/renderWithProviders';
import { RoutingApiError, type RemoteRoute } from '@/shared/routing/types';

import type { Stop } from '../../../schema/stopSchema';
import { clearDayRoutingCache } from '../hooks/useDayRouting';
import { DayRoute } from './DayRoute';

const mockFetchRoute = jest.fn();

jest.mock('@/shared/routing/routingApi', () => ({
  routingApi: { fetchRoute: (...args: unknown[]) => mockFetchRoute(...args) },
}));
jest.mock('@/shared/auth/tokenStorage', () => ({
  loadToken: jest.fn().mockResolvedValue('token'),
  saveToken: jest.fn(),
  clearToken: jest.fn(),
}));

const lisbon = { latitude: 38.7223, longitude: -9.1393 };
const belem = { latitude: 38.6916, longitude: -9.216 };
const detour = { latitude: 38.7, longitude: -9.18 };

const makeStop = (id: string, coordinates: Stop['coordinates']): Stop => ({
  id,
  updatedAt: '2026-01-01T00:00:00.000Z',
  tripId: 't',
  date: '2026-12-13',
  type: 'attraction',
  title: id,
  startTime: '09:00',
  durationMin: 30,
  notes: '',
  url: '',
  coordinates,
});

const stops = [makeStop('Hotel', lisbon), makeStop('Belém Tower', belem)];

const remote = (distanceMeters: number, durationSeconds: number): RemoteRoute => ({
  legs: [{ distanceMeters, durationSeconds }],
  totalMeters: distanceMeters,
  totalSeconds: durationSeconds,
  path: [lisbon, detour, belem],
});

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.press(screen.getByRole('button', { name: /Show route on map/ }));
};

beforeEach(() => {
  mockFetchRoute.mockReset();
  clearDayRoutingCache();
});

describe('DayRoute with real routes', () => {
  it('does not ask for a route while closed', async () => {
    await renderWithProviders(<DayRoute stops={stops} />);

    expect(mockFetchRoute).not.toHaveBeenCalled();
  });

  it('asks for a walking route when opened and shows its distance, time and line', async () => {
    mockFetchRoute.mockResolvedValue(remote(9800, 7200));
    const user = userEvent.setup();
    await renderWithProviders(<DayRoute stops={stops} />);

    await open(user);

    expect(await screen.findAllByText('9.8 km · 2 h')).toHaveLength(2);
    expect(mockFetchRoute).toHaveBeenCalledWith('token', 'walking', [lisbon, belem], expect.anything());
    expect(screen.getByLabelText(/^line: /).props.accessibilityLabel).toBe(
      `line: ${[lisbon, detour, belem].map((c) => `${c.latitude},${c.longitude}`).join(' ')}`,
    );
    expect(screen.getByText(/Routes by openrouteservice.org/)).toBeVisible();
    expect(screen.queryByText(/in a straight line/)).toBeNull();
    expect(screen.getByText('2 stops · 9.8 km · 2 h')).toBeVisible();
  });

  it('shows straight lines while the route is loading', async () => {
    mockFetchRoute.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    await renderWithProviders(<DayRoute stops={stops} />);

    await open(user);

    expect(screen.getByText(/Finding the route/)).toBeVisible();
    expect(screen.getAllByText('7.5 km').length).toBeGreaterThan(0);
  });

  it('asks again for the other mode and uses the answer', async () => {
    mockFetchRoute
      .mockResolvedValueOnce(remote(9800, 7200))
      .mockResolvedValueOnce(remote(8200, 900));
    const user = userEvent.setup();
    await renderWithProviders(<DayRoute stops={stops} />);
    await open(user);
    await screen.findAllByText('9.8 km · 2 h');

    await user.press(screen.getByRole('radio', { name: 'Driving' }));

    expect(await screen.findAllByText('8.2 km · 15 min')).toHaveLength(2);
    expect(mockFetchRoute).toHaveBeenLastCalledWith('token', 'driving', [lisbon, belem], expect.anything());
  });

  it('keeps the answer for a mode and does not ask twice', async () => {
    mockFetchRoute.mockResolvedValue(remote(9800, 7200));
    const user = userEvent.setup();
    await renderWithProviders(<DayRoute stops={stops} />);
    await open(user);
    await screen.findAllByText('9.8 km · 2 h');

    await user.press(screen.getByRole('button', { name: /Hide route/ }));
    await user.press(screen.getByRole('button', { name: /Show route on map/ }));

    expect(await screen.findAllByText('9.8 km · 2 h')).toHaveLength(2);
    expect(mockFetchRoute).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['noRoute', /No route was found between these stops/],
    ['unavailable', /Routes are not available right now/],
    ['network', /Routes are not available right now/],
  ] as const)('falls back to straight lines when the answer is %s', async (code, message) => {
    mockFetchRoute.mockRejectedValue(new RoutingApiError(code));
    const user = userEvent.setup();
    await renderWithProviders(<DayRoute stops={stops} />);

    await open(user);

    expect(await screen.findByText(message)).toBeVisible();
    expect(screen.getAllByText('7.5 km').length).toBeGreaterThan(0);
  });

  it('shows the mode names in Polish', async () => {
    mockFetchRoute.mockResolvedValue(remote(9800, 7200));
    const user = userEvent.setup();
    await renderWithProviders(<DayRoute stops={stops} />, { language: 'pl' });

    await user.press(screen.getByRole('button', { name: /Pokaż trasę na mapie/ }));

    expect(screen.getByRole('radio', { name: 'Pieszo' })).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Samochodem' })).toBeVisible();
    await act(async () => {});
  });
});
