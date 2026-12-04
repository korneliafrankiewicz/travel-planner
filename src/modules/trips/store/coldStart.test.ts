import AsyncStorage from '@react-native-async-storage/async-storage';

import { flushStorage, launchApp, waitForHydration } from '@/test-utils/storeTestUtils';

const user = { id: 'u1', name: 'Anna', email: 'anna@example.com' };
const trip = {
  title: 'Rome',
  destination: 'Rome, Italy',
  notes: '',
  startDate: '2027-01-02',
  endDate: '2027-01-04',
};

const launch = async () => {
  const app = launchApp(() => ({
    session: jest.requireActual<typeof import('@/shared/auth/sessionStore')>('@/shared/auth/sessionStore'),
    trips: jest.requireActual<typeof import('./tripsStore')>('./tripsStore'),
    stops: jest.requireActual<typeof import('./stopsStore')>('./stopsStore'),
    auth: jest.requireMock<typeof import('@/shared/auth/authService')>('@/shared/auth/authService'),
    token: jest.requireActual<typeof import('@/shared/auth/tokenStorage')>('@/shared/auth/tokenStorage'),
  }));
  await waitForHydration(app.trips.useTripsStore);
  await waitForHydration(app.stops.useStopsStore);
  await waitForHydration(app.session.useSessionStore);
  return app;
};

// The token lives in secure storage, which a phone keeps between launches. The fake one in tests
// starts empty with every simulated launch, so the token is put back.
const withSavedToken = async (app: Awaited<ReturnType<typeof launch>>) => {
  await app.token.saveToken('token-1');
  return app;
};

const titles = (app: Awaited<ReturnType<typeof launch>>) =>
  app.trips.useTripsStore.getState().trips.map((item) => item.title);

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('a trip after the app was closed and opened again', () => {
  it('is still there when the saved session is restored', async () => {
    const first = await launch();
    jest.mocked(first.auth.authService.signIn).mockResolvedValue({ token: 'token-1', user });
    await first.session.useSessionStore.getState().signIn({ email: user.email, password: 'Secret123' });
    first.trips.useTripsStore.getState().addTrip(trip);
    await flushStorage();

    const second = await withSavedToken(await launch());
    jest.mocked(second.auth.authService.getUser).mockResolvedValue(user);
    await second.session.useSessionStore.getState().restore();
    await flushStorage();

    expect(second.session.useSessionStore.getState().status).toBe('signedIn');
    expect(titles(second)).toContain('Rome');
  });

  it('is still there when the app starts offline with the saved user', async () => {
    const first = await launch();
    jest.mocked(first.auth.authService.signIn).mockResolvedValue({ token: 'token-1', user });
    await first.session.useSessionStore.getState().signIn({ email: user.email, password: 'Secret123' });
    first.trips.useTripsStore.getState().addTrip(trip);
    await flushStorage();

    const second = await withSavedToken(await launch());
    jest.mocked(second.auth.authService.getUser).mockRejectedValue(new Error('offline'));
    await second.session.useSessionStore.getState().restore();

    expect(titles(second)).toContain('Rome');
  });

  it('is still there after several restarts in a row', async () => {
    const first = await launch();
    jest.mocked(first.auth.authService.signIn).mockResolvedValue({ token: 'token-1', user });
    await first.session.useSessionStore.getState().signIn({ email: user.email, password: 'Secret123' });
    first.trips.useTripsStore.getState().addTrip(trip);
    await flushStorage();

    for (let launchNumber = 0; launchNumber < 3; launchNumber += 1) {
      const next = await withSavedToken(await launch());
      jest.mocked(next.auth.authService.getUser).mockResolvedValue(user);
      await next.session.useSessionStore.getState().restore();
      await flushStorage();
      expect(titles(next)).toContain('Rome');
    }
  });
});
