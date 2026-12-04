export type LatLng = { latitude: number; longitude: number };

export type MapRegion = LatLng & {
  latitudeDelta: number;
  longitudeDelta: number;
};

const MIN_DELTA = 0.02;
const PADDING_FACTOR = 1.5;

export const getRegionForCoordinates = (points: LatLng[]): MapRegion | null => {
  if (points.length === 0) {
    return null;
  }
  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);

  return {
    latitude: (minLatitude + maxLatitude) / 2,
    longitude: (minLongitude + maxLongitude) / 2,
    latitudeDelta: Math.max((maxLatitude - minLatitude) * PADDING_FACTOR, MIN_DELTA),
    longitudeDelta: Math.max((maxLongitude - minLongitude) * PADDING_FACTOR, MIN_DELTA),
  };
};
