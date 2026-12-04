import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { scopeStoreToAccount } from '@/shared/store/accountScopedStore';
import { createSafeJsonStorage } from '@/shared/store/safeStorage';
import { usePersistHydrated } from '@/shared/store/usePersistHydrated';

import { useSyncQueueStore } from '../sync/syncQueueStore';
import { NEVER_CHANGED, parseStoredTrips, type Trip } from '../schema/tripSchema';
import { useStopsStore } from './stopsStore';

export type { Trip };

export type NewTripInput = Pick<
  Trip,
  'title' | 'destination' | 'notes' | 'startDate' | 'endDate'
>;

type TripsState = {
  trips: Trip[];
  addTrip: (input: NewTripInput) => void;
  updateTrip: (id: string, input: NewTripInput) => void;
  deleteTrip: (id: string) => void;
  resetToSamples: () => void;
  clear: () => void;
};

// TODO: replace the hard-coded sample trips with real data once the backend exists.
const sampleTrips: Trip[] = [
  {
    id: 'sample-lisbon',
    title: 'Lisbon city break',
    destination: 'Lisbon, Portugal',
    notes: '',
    startDate: '2026-12-13',
    endDate: '2026-12-15',
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-tatra',
    title: 'Tatra Mountains',
    destination: 'Zakopane, Poland',
    notes: '',
    startDate: '2026-08-14',
    endDate: '2026-08-17',
    updatedAt: NEVER_CHANGED,
  },
];

export const useTripsStore = create<TripsState>()(
  persist(
    (set) => ({
      trips: sampleTrips,
      addTrip: (input) => {
        const id = Crypto.randomUUID();
        const updatedAt = new Date().toISOString();
        set((state) => ({ trips: [...state.trips, { ...input, id, updatedAt }] }));
        useSyncQueueStore.getState().recordSave('trip', id, updatedAt);
      },
      updateTrip: (id, input) => {
        const updatedAt = new Date().toISOString();
        set((state) => ({
          trips: state.trips.map((trip) => (trip.id === id ? { ...trip, ...input, updatedAt } : trip)),
        }));
        useSyncQueueStore.getState().recordSave('trip', id, updatedAt);
      },
      deleteTrip: (id) => {
        set((state) => ({ trips: state.trips.filter((trip) => trip.id !== id) }));
        useStopsStore.getState().deleteTripStops(id);
        useSyncQueueStore.getState().recordDelete('trip', id, new Date().toISOString());
      },
      resetToSamples: () => set({ trips: sampleTrips }),
      clear: () => set({ trips: [] }),
    }),
    {
      name: 'trips',
      version: 1,
      storage: createSafeJsonStorage<Pick<TripsState, 'trips'>>(),
      partialize: ({ trips }) => ({ trips }),
      // An empty saved list is valid and must not bring the sample trips back.
      merge: (persisted, current) => {
        const stored = parseStoredTrips((persisted as Partial<TripsState> | undefined)?.trips);
        return { ...current, trips: stored ?? current.trips };
      },
    },
  ),
);

scopeStoreToAccount(useTripsStore, {
  baseName: 'trips',
  initialState: () => ({ trips: sampleTrips }),
  emptyState: () => ({ trips: [] }),
});

export const useTripsHydrated = (): boolean => usePersistHydrated(useTripsStore.persist);
