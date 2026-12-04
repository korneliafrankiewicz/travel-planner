import { MAX_LATITUDE, MAX_LONGITUDE, type Coordinates } from '../../../schema/stopSchema';
import { getRegionForCoordinates, type MapRegion } from '@/shared/maps/region';
import { parseCoordinate } from '../schema/stopFormSchema';

export const DEFAULT_PICKER_REGION: MapRegion = {
  latitude: 50,
  longitude: 10,
  latitudeDelta: 30,
  longitudeDelta: 30,
};

const DECIMALS = 6;
const FULL_TURN = 360;

const round = (value: number): number => Number(value.toFixed(DECIMALS));

// A longitude past the date line is wrapped into range (190 is -170); rounded to about 10 cm.
export const toPickedCoordinates = ({ latitude, longitude }: Coordinates): Coordinates => ({
  latitude: round(Math.min(MAX_LATITUDE, Math.max(-MAX_LATITUDE, latitude))),
  longitude: round(
    longitude > MAX_LONGITUDE || longitude < -MAX_LONGITUDE
      ? ((((longitude + MAX_LONGITUDE) % FULL_TURN) + FULL_TURN) % FULL_TURN) - MAX_LONGITUDE
      : longitude,
  ),
});

// A coordinate as it is typed into the form: "38.7223", never "3.87223e+1".
export const formatCoordinate = (value: number): string => String(round(value));

export const getFormCoordinates = (values: {
  latitude: string;
  longitude: string;
}): Coordinates | null => {
  const latitude = parseCoordinate(values.latitude, MAX_LATITUDE);
  const longitude = parseCoordinate(values.longitude, MAX_LONGITUDE);
  return latitude !== null && longitude !== null ? { latitude, longitude } : null;
};

export const getPickerRegion = (current: Coordinates | null, tripPlaces: Coordinates[]): MapRegion =>
  getRegionForCoordinates(current !== null ? [current] : tripPlaces) ?? DEFAULT_PICKER_REGION;
