import { getRegionForCoordinates } from './region';

describe('getRegionForCoordinates', () => {
  it('returns null when there are no points', () => {
    expect(getRegionForCoordinates([])).toBeNull();
  });

  it('centres on a single point and does not zoom in too far', () => {
    expect(getRegionForCoordinates([{ latitude: 38.7, longitude: -9.1 }])).toEqual({
      latitude: 38.7,
      longitude: -9.1,
      latitudeDelta: 0.02,
      longitudeDelta: 0.02,
    });
  });

  it('centres between the outermost points and leaves room around them', () => {
    const region = getRegionForCoordinates([
      { latitude: 10, longitude: 20 },
      { latitude: 12, longitude: 26 },
    ]);

    expect(region).toEqual({
      latitude: 11,
      longitude: 23,
      latitudeDelta: 3,
      longitudeDelta: 9,
    });
  });
});
