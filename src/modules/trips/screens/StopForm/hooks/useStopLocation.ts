import { useState } from 'react';
import { Platform } from 'react-native';

import type { PlaceResult } from '@/shared/geocoding/searchPlaces';
import { getRegionForCoordinates } from '@/shared/maps/region';

import type { Coordinates } from '../../../schema/stopSchema';
import { formatCoordinate, getFormCoordinates } from '../utils/pickedLocation';
import type { StopFormState } from './useStopForm';

export const useStopLocation = (form: StopFormState, tripPlaces: Coordinates[]) => {
  const { values, setField } = form;
  const [pickingLocation, setPickingLocation] = useState(false);

  const canPickLocation = Platform.OS !== 'web';
  const currentLocation = getFormCoordinates(values);
  const hasLocationText = values.latitude !== '' || values.longitude !== '';

  const searchNear = currentLocation ?? getRegionForCoordinates(tripPlaces);

  const applyLocation = ({ latitude, longitude }: Coordinates) => {
    setField('latitude', formatCoordinate(latitude));
    setField('longitude', formatCoordinate(longitude));
  };

  const handleLocationPicked = (coordinates: Coordinates) => {
    applyLocation(coordinates);
    setPickingLocation(false);
  };

  const handlePlaceFound = (place: PlaceResult) => {
    applyLocation(place.coordinates);
    if (values.title.trim() === '') {
      setField('title', place.name);
    }
  };

  const handleLocationClear = () => {
    setField('latitude', '');
    setField('longitude', '');
  };

  return {
    pickingLocation,
    setPickingLocation,
    canPickLocation,
    currentLocation,
    hasLocationText,
    searchNear,
    handleLocationPicked,
    handlePlaceFound,
    handleLocationClear,
  };
};

export type StopLocationState = ReturnType<typeof useStopLocation>;
