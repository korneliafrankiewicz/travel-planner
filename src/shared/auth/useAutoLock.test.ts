import { renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { usePinStore } from './pinStore';
import { useAutoLock } from './useAutoLock';

const MINUTE = 60 * 1000;
const NOW = 1_700_000_000_000;

let listener: (state: AppStateStatus) => void;
const remove = jest.fn();

// The app goes to the background, `awayMs` pass, and it comes back.
const leaveAndReturn = (awayMs: number) => {
  const now = jest.spyOn(Date, 'now');
  now.mockReturnValue(NOW);
  listener('background');
  now.mockReturnValue(NOW + awayMs);
  listener('inactive');
  listener('active');
};

beforeEach(() => {
  remove.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    listener = handler as (state: AppStateStatus) => void;
    return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  usePinStore.setState({ status: 'set', locked: false, lockAfter: 'tenMinutes' });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useAutoLock', () => {
  it('locks the app when it comes back after longer than the chosen time', async () => {
    await renderHook(() => useAutoLock());

    leaveAndReturn(10 * MINUTE);

    expect(usePinStore.getState().locked).toBe(true);
  });

  it('leaves the app open when it comes back sooner', async () => {
    await renderHook(() => useAutoLock());

    leaveAndReturn(9 * MINUTE);

    expect(usePinStore.getState().locked).toBe(false);
  });

  it('locks on every return when set to immediately', async () => {
    usePinStore.setState({ lockAfter: 'immediately' });
    await renderHook(() => useAutoLock());

    leaveAndReturn(1000);

    expect(usePinStore.getState().locked).toBe(true);
  });

  it('never locks on return when set to only when the app starts', async () => {
    usePinStore.setState({ lockAfter: 'appStart' });
    await renderHook(() => useAutoLock());

    leaveAndReturn(5 * 60 * MINUTE);

    expect(usePinStore.getState().locked).toBe(false);
  });

  it('does not lock when there is no PIN', async () => {
    usePinStore.setState({ status: 'none' });
    await renderHook(() => useAutoLock());

    leaveAndReturn(60 * MINUTE);

    expect(usePinStore.getState().locked).toBe(false);
  });

  it('does not count a system dialog as leaving the app', async () => {
    usePinStore.setState({ lockAfter: 'immediately' });
    await renderHook(() => useAutoLock());

    // The Face ID prompt makes the app inactive, and it comes back active. It never went to the
    // background.
    listener('inactive');
    listener('active');

    expect(usePinStore.getState().locked).toBe(false);
  });

  it('measures each absence on its own', async () => {
    await renderHook(() => useAutoLock());
    leaveAndReturn(11 * MINUTE);
    usePinStore.setState({ locked: false });

    leaveAndReturn(1 * MINUTE);

    expect(usePinStore.getState().locked).toBe(false);
  });

  it('stops listening when the screen goes away', async () => {
    const { unmount } = await renderHook(() => useAutoLock());

    await unmount();

    expect(remove).toHaveBeenCalledTimes(1);
  });
});
