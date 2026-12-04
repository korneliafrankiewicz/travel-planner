import { z } from 'zod';

// Place search by name or address, using Photon (https://photon.komoot.io), a search service
// The public Photon server is for light use: callers must debounce typing and cancel stale requests.
const PHOTON_URL = 'https://photon.komoot.io/api/';

export const MIN_QUERY_LENGTH = 3;
const MAX_RESULTS = 5;
const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;
// Photon rejects any other language.
const PHOTON_LANGUAGES: readonly string[] = ['en', 'de', 'fr'];

export type PlaceCoordinates = { latitude: number; longitude: number };

export type PlaceResult = {
  id: string;
  name: string;
  details: string;
  coordinates: PlaceCoordinates;
};

export class PlaceSearchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlaceSearchError';
  }
}

const optionalText = z.string().optional();

const featureSchema = z.object({
  geometry: z.object({
    // GeoJSON order: longitude first, then latitude.
    coordinates: z.tuple([
      z.number().min(-MAX_LONGITUDE).max(MAX_LONGITUDE),
      z.number().min(-MAX_LATITUDE).max(MAX_LATITUDE),
    ]),
  }),
  properties: z.object({
    osm_type: optionalText,
    osm_id: z.number().optional(),
    name: optionalText,
    street: optionalText,
    housenumber: optionalText,
    city: optionalText,
    state: optionalText,
    country: optionalText,
  }),
});

const responseSchema = z.object({ features: z.array(z.unknown()) });

const clean = (text: string | undefined): string => text?.trim() ?? '';

const toPlaceResult = (feature: unknown): PlaceResult | null => {
  const parsed = featureSchema.safeParse(feature);
  if (!parsed.success) {
    return null;
  }
  const { geometry, properties } = parsed.data;
  const [longitude, latitude] = geometry.coordinates;

  const street = [clean(properties.street), clean(properties.housenumber)]
    .filter((part) => part !== '')
    .join(' ');
  const name = clean(properties.name) || street || clean(properties.city);
  if (name === '') {
    return null;
  }

  const details = [street, clean(properties.city), clean(properties.country)].filter(
    (part, index, parts) => part !== '' && part !== name && parts.indexOf(part) === index,
  );

  const hasOsmId = properties.osm_type !== undefined && properties.osm_id !== undefined;
  return {
    id: hasOsmId ? `${properties.osm_type}${properties.osm_id}` : `${latitude},${longitude}`,
    name,
    details: details.join(', '),
    coordinates: { latitude, longitude },
  };
};

type SearchOptions = {
  language: string;
  near?: PlaceCoordinates | null;
  signal?: AbortSignal;
};

export const searchPlaces = async (
  query: string,
  { language, near = null, signal }: SearchOptions,
): Promise<PlaceResult[]> => {
  const text = query.trim();
  if (text.length < MIN_QUERY_LENGTH) {
    return [];
  }

  const parameters = [`q=${encodeURIComponent(text)}`, `limit=${MAX_RESULTS * 2}`];
  if (PHOTON_LANGUAGES.includes(language)) {
    parameters.push(`lang=${language}`);
  }
  if (near !== null) {
    parameters.push(`lat=${near.latitude}`, `lon=${near.longitude}`);
  }

  let body: unknown;
  try {
    const response = await fetch(`${PHOTON_URL}?${parameters.join('&')}`, { signal });
    if (!response.ok) {
      throw new PlaceSearchError(`The search service answered with status ${response.status}`);
    }
    body = await response.json();
  } catch (error) {
    if (signal?.aborted === true || error instanceof PlaceSearchError) {
      throw error;
    }
    throw new PlaceSearchError('The search service could not be reached');
  }

  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) {
    throw new PlaceSearchError('The search service answered with something unexpected');
  }

  // Photon can list one place twice, so ask for more than needed and drop the repeats.
  const seen = new Set<string>();
  return parsed.data.features
    .flatMap((feature) => toPlaceResult(feature) ?? [])
    .filter((place) => {
      const key = `${place.id}|${place.name}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .slice(0, MAX_RESULTS);
};
