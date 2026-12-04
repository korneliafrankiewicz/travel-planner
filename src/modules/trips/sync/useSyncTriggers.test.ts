import { renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { syncNow } from './syncEngine';
import { useSyncQueueStore } from './syncQueueStore';
import { SYNC_DELAY_MS, useSyncTriggers } from './useSyncTriggers';

jest.mock('./syncEngine', () => ({ syncNow: jest.fn(async () => {}) }));

const ID = '0b6b1f5e-7c1a-4a55-9d0e-3f1f2c4b8a10';
let listener: (state: AppStateStatus) => void;
const remove = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(syncNow).mockClear();
  remove.mockClear();
  useSyncQueueStore.setState({ entries: [] });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    listener = handler as (state: AppStateStatus) => void;
    return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useSyncTriggers', () => {
  it('syncs when it is switched on, and does nothing while it is off', async () => {
    await renderHook(() => useSyncTriggers(false));
    expect(syncNow).not.toHaveBeenCalled();

    await renderHook(() => useSyncTriggers(true));
    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('syncs when the app comes back to the foreground', async () => {
    await renderHook(() => useSyncTriggers(true));
    jest.mocked(syncNow).mockClear();

    listener('background');
    expect(syncNow).not.toHaveBeenCalled();
    listener('active');
    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('syncs once, a moment after changes were made', async () => {
    await renderHook(() => useSyncTriggers(true));
    jest.mocked(syncNow).mockClear();

    useSyncQueueStore.getState().recordSave('trip', ID, '2027-01-01T10:00:00.000Z');
    jest.advanceTimersByTime(SYNC_DELAY_MS - 1);
    useSyncQueueStore.getState().recordSave('stop', ID, '2027-01-01T10:00:01.000Z');
    jest.advanceTimersByTime(SYNC_DELAY_MS - 1);
    expect(syncNow).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('does not sync again just because a change was sent', async () => {
    useSyncQueueStore.getState().recordSave('trip', ID, '2027-01-01T10:00:00.000Z');
    await renderHook(() => useSyncTriggers(true));
    jest.mocked(syncNow).mockClear();

    useSyncQueueStore.getState().markSent(useSyncQueueStore.getState().entries[0]);
    jest.advanceTimersByTime(SYNC_DELAY_MS * 2);

    expect(syncNow).not.toHaveBeenCalled();
  });

  it('stops listening when it is switched off', async () => {
    const { unmount } = await renderHook(() => useSyncTriggers(true));
    jest.mocked(syncNow).mockClear();

    await unmount();
    useSyncQueueStore.getState().recordSave('trip', ID, '2027-01-01T10:00:00.000Z');
    jest.advanceTimersByTime(SYNC_DELAY_MS * 2);

    expect(remove).toHaveBeenCalled();
    expect(syncNow).not.toHaveBeenCalled();
  });
});
