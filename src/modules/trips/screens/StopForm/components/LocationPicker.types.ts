import type { Coordinates } from '../../../schema/stopSchema';

export type LocationPickerProps = {
  visible: boolean;
  initialCoordinates: Coordinates | null;
  tripPlaces: Coordinates[];
  onConfirm: (coordinates: Coordinates) => void;
  onCancel: () => void;
};
