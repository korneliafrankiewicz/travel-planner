import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { scopeStoreToAccount } from '@/shared/store/accountScopedStore';
import { createSafeJsonStorage } from '@/shared/store/safeStorage';
import { usePersistHydrated } from '@/shared/store/usePersistHydrated';

import { parseStoredStops, type Stop, type StopInput } from '../schema/stopSchema';
import { NEVER_CHANGED } from '../schema/tripSchema';
import { useSyncQueueStore } from '../sync/syncQueueStore';

type StopsState = {
  stops: Stop[];
  addStop: (tripId: string, input: StopInput) => void;
  updateStop: (id: string, input: StopInput) => void;
  deleteStop: (id: string) => void;
  deleteTripStops: (tripId: string) => void;
  resetToSamples: () => void;
  clear: () => void;
};

const sampleStops: Stop[] = [
  {
    id: 'sample-stop-1',
    tripId: 'sample-lisbon',
    date: '2026-12-13',
    type: 'lodging',
    title: 'Hotel check-in',
    startTime: '15:00',
    durationMin: 30,
    notes: 'Alfama district',
    url: '',
    coordinates: { latitude: 38.711, longitude: -9.1303 },
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-stop-2',
    tripId: 'sample-lisbon',
    date: '2026-12-13',
    type: 'meal',
    title: 'Dinner at Time Out Market',
    startTime: '19:30',
    durationMin: 90,
    notes: '',
    url: '',
    coordinates: { latitude: 38.7071, longitude: -9.1457 },
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-stop-3',
    tripId: 'sample-lisbon',
    date: '2026-12-14',
    type: 'attraction',
    title: 'Belém Tower',
    startTime: '10:00',
    durationMin: 90,
    notes: '',
    url: '',
    coordinates: { latitude: 38.6916, longitude: -9.216 },
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-stop-4',
    tripId: 'sample-lisbon',
    date: '2026-12-14',
    type: 'meal',
    title: 'Pastéis de Belém',
    startTime: '12:00',
    durationMin: 45,
    notes: '',
    url: '',
    coordinates: { latitude: 38.6975, longitude: -9.2032 },
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-stop-5',
    tripId: 'sample-lisbon',
    date: '2026-12-15',
    type: 'attraction',
    title: 'Sintra day trip',
    startTime: '09:00',
    durationMin: 480,
    notes: '',
    url: '',
    coordinates: { latitude: 38.7876, longitude: -9.3906 },
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-stop-6',
    tripId: 'sample-tatra',
    date: '2026-08-14',
    type: 'lodging',
    title: 'Check in',
    startTime: '16:00',
    durationMin: 30,
    notes: '',
    url: '',
    coordinates: { latitude: 49.2992, longitude: 19.9496 },
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-stop-7',
    tripId: 'sample-tatra',
    date: '2026-08-15',
    type: 'attraction',
    title: 'Morskie Oko hike',
    startTime: '08:00',
    durationMin: 360,
    notes: '',
    url: '',
    coordinates: { latitude: 49.1988, longitude: 20.0708 },
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-stop-8',
    tripId: 'sample-tatra',
    date: '2026-08-16',
    type: 'meal',
    title: 'Lunch at the shelter',
    startTime: '13:00',
    durationMin: 60,
    notes: '',
    url: '',
    coordinates: { latitude: 49.2005, longitude: 20.0705 },
    updatedAt: NEVER_CHANGED,
  },
  {
    id: 'sample-stop-9',
    tripId: 'sample-tatra',
    date: '2026-08-17',
    type: 'other',
    title: 'Drive home',
    startTime: '10:00',
    durationMin: 240,
    notes: '',
    url: '',
    coordinates: null,
    updatedAt: NEVER_CHANGED,
  },
];

export const useStopsStore = create<StopsState>()(
  persist(
    (set, get) => ({
      stops: sampleStops,
      addStop: (tripId, input) => {
        const id = Crypto.randomUUID();
        const updatedAt = new Date().toISOString();
        set((state) => ({ stops: [...state.stops, { ...input, tripId, id, updatedAt }] }));
        useSyncQueueStore.getState().recordSave('stop', id, updatedAt);
      },
      updateStop: (id, input) => {
        const updatedAt = new Date().toISOString();
        set((state) => ({
          stops: state.stops.map((stop) => (stop.id === id ? { ...stop, ...input, updatedAt } : stop)),
        }));
        useSyncQueueStore.getState().recordSave('stop', id, updatedAt);
      },
      deleteStop: (id) => {
        set((state) => ({ stops: state.stops.filter((stop) => stop.id !== id) }));
        useSyncQueueStore.getState().recordDelete('stop', id, new Date().toISOString());
      },
      deleteTripStops: (tripId) => {
        const removed = get().stops.filter((stop) => stop.tripId === tripId).map((stop) => stop.id);
        set((state) => ({ stops: state.stops.filter((stop) => stop.tripId !== tripId) }));
        useSyncQueueStore.getState().forgetStops(removed);
      },
      resetToSamples: () => set({ stops: sampleStops }),
      clear: () => set({ stops: [] }),
    }),
    {
      name: 'stops',
      version: 1,
      storage: createSafeJsonStorage<Pick<StopsState, 'stops'>>(),
      partialize: ({ stops }) => ({ stops }),
      merge: (persisted, current) => {
        const stored = parseStoredStops((persisted as Partial<StopsState> | undefined)?.stops);
        return { ...current, stops: stored ?? current.stops };
      },
    },
  ),
);

scopeStoreToAccount(useStopsStore, {
  baseName: 'stops',
  initialState: () => ({ stops: sampleStops }),
  emptyState: () => ({ stops: [] }),
});

export const useStopCount = (tripId: string): number =>
  useStopsStore((state) => state.stops.filter((stop) => stop.tripId === tripId).length);

export const useStopsHydrated = (): boolean => usePersistHydrated(useStopsStore.persist);
