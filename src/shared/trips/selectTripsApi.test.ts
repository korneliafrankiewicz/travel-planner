import { selectTripsApi } from './selectTripsApi';

describe('selectTripsApi', () => {
  it('is the real API when there is a server', () => {
    const api = selectTripsApi({ kind: 'http', baseUrl: 'https://api.example.com' });
    expect(api).not.toBeNull();
    expect(Object.keys(api!).sort()).toEqual([
      'changesSince',
      'deleteStop',
      'deleteTrip',
      'putStop',
      'putTrip',
    ]);
  });

  it('is nothing without a server, because there is nothing to sync with', () => {
    expect(selectTripsApi({ kind: 'fake' })).toBeNull();
  });
});
