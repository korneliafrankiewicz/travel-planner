import type { StopMarker } from '../utils/mapMarkers';

export type StopsMapProps = {
  markers: StopMarker[];
  onMarkerPress: (stopId: string) => void;
};
