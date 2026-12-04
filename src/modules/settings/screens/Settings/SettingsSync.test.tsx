import { screen, userEvent } from '@testing-library/react-native';

import { useSyncQueueStore } from '@/modules/trips/sync/syncQueueStore';
import { initialSyncStatus, useSyncStatusStore } from '@/modules/trips/sync/syncStatusStore';
import { i18n } from '@/shared/i18n';
import { renderWithProviders } from '@/test-utils/renderWithProviders';

import Settings from './Settings';
import { mockPush, resetSettingsTestState } from './settingsTestHelpers';
import { useSettingsStore } from './store/settingsStore';

const mockSyncNow = jest.fn(async () => {});
let mockAvailable = true;

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/modules/trips/sync/syncEngine', () => ({
  isSyncAvailable: () => mockAvailable,
  syncNow: () => mockSyncNow(),
}));

const ID = '0b6b1f5e-7c1a-4a55-9d0e-3f1f2c4b8a10';

beforeEach(async () => {
  await resetSettingsTestState();
  mockAvailable = true;
  mockSyncNow.mockClear();
  useSyncStatusStore.setState(initialSyncStatus);
  useSyncQueueStore.setState({ entries: [] });
});

describe('sync row', () => {
  it('is hidden when no server is set', async () => {
    mockAvailable = false;

    await renderWithProviders(<Settings />);

    expect(screen.queryByRole('button', { name: 'Sync trips' })).toBeNull();
  });

  it('syncs now when it is pressed', async () => {
    const user = userEvent.setup();
    await renderWithProviders(<Settings />);

    await user.press(screen.getByRole('button', { name: 'Sync trips' }));

    expect(mockSyncNow).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{}, 'Not synced yet'],
    [{ phase: 'syncing' as const }, 'Syncing…'],
    [{ phase: 'offline' as const }, 'Offline'],
    [{ phase: 'retrying' as const }, 'Will try again soon'],
    [{ lastSyncedAt: '2027-01-01T10:00:00.000Z' }, /^Synced at /],
    [{ rejected: 2 }, 'Not synced yet · 2 changes could not be saved'],
  ])('shows the state %j', async (state, expected) => {
    useSyncStatusStore.setState(state);

    await renderWithProviders(<Settings />);

    expect(screen.getByText(expected)).toBeVisible();
  });

  it('shows how many changes wait to be sent', async () => {
    useSyncQueueStore.getState().recordSave('trip', ID, '2027-01-01T10:00:00.000Z');
    useSyncStatusStore.setState({ phase: 'offline' });

    await renderWithProviders(<Settings />);

    expect(screen.getByText('Offline · 1 change waiting')).toBeVisible();
  });

  it('is in Polish when the language is Polish', async () => {
    useSettingsStore.setState({ language: 'pl' });
    await i18n.changeLanguage('pl');
    useSyncStatusStore.setState({ phase: 'offline' });
    useSyncQueueStore.getState().recordSave('trip', ID, '2027-01-01T10:00:00.000Z');

    await renderWithProviders(<Settings />, { language: 'pl' });

    expect(screen.getByText('Brak połączenia · 1 zmiana czeka')).toBeVisible();
  });
});
