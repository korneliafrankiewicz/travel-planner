import { useEffect, useState } from 'react';

import {
  MIN_QUERY_LENGTH,
  searchPlaces,
  type PlaceCoordinates,
  type PlaceResult,
} from '@/shared/geocoding/searchPlaces';

// The public search server is meant for light use, so no search per keystroke.
export const SEARCH_DEBOUNCE_MS = 500;

export type PlaceSearchState =
  | { status: 'idle'; results: [] }
  | { status: 'loading'; results: [] }
  | { status: 'success'; results: PlaceResult[] }
  | { status: 'error'; results: [] };

type Settled = { key: string; state: PlaceSearchState };

export const usePlaceSearch = (
  query: string,
  language: string,
  near: PlaceCoordinates | null,
): PlaceSearchState => {
  const text = query.trim();
  const nearLatitude = near?.latitude ?? null;
  const nearLongitude = near?.longitude ?? null;
  const key = `${text}|${language}|${nearLatitude}|${nearLongitude}`;
  const [settled, setSettled] = useState<Settled | null>(null);

  useEffect(() => {
    if (text.length < MIN_QUERY_LENGTH) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const point =
        nearLatitude !== null && nearLongitude !== null
          ? { latitude: nearLatitude, longitude: nearLongitude }
          : null;
      searchPlaces(text, { language, near: point, signal: controller.signal })
        .then((results) => setSettled({ key, state: { status: 'success', results } }))
        .catch(() => {
          // A search that was replaced is cancelled on purpose and is not an error.
          if (!controller.signal.aborted) {
            setSettled({ key, state: { status: 'error', results: [] } });
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, text, language, nearLatitude, nearLongitude]);

  if (text.length < MIN_QUERY_LENGTH) {
    return { status: 'idle', results: [] };
  }
  return settled?.key === key ? settled.state : { status: 'loading', results: [] };
};
