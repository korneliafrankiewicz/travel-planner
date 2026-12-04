import { Redirect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { StopForm } from '../StopForm/StopForm';
import { useStopForm } from '../StopForm/hooks/useStopForm';
import { useTripPlaces } from '../StopForm/hooks/useTripPlaces';
import { useStopsStore } from '../../store/stopsStore';
import { useTripsStore, type Trip } from '../../store/tripsStore';
import { toIsoDate } from '@/shared/utils/date';
import { getTripDays } from '../../utils/tripDates';

const DEFAULT_START_TIME = '09:00';
const DEFAULT_DURATION = '60';

type NewStopFormProps = {
  trip: Trip;
  date: string;
};

const NewStopForm = ({ trip, date }: NewStopFormProps) => {
  const { t } = useTranslation('trips');
  const addStop = useStopsStore((state) => state.addStop);
  const tripPlaces = useTripPlaces(trip.id);

  const form = useStopForm({
    trip,
    initialValues: {
      type: 'attraction',
      title: '',
      date,
      startTime: DEFAULT_START_TIME,
      duration: DEFAULT_DURATION,
      notes: '',
      url: '',
      latitude: '',
      longitude: '',
    },
    keepDate: null,
    onSave: (input) => addStop(trip.id, input),
  });

  return (
    <StopForm
      title={t('stop.newTitle')}
      submitLabel={t('stop.save')}
      form={form}
      tripPlaces={tripPlaces}
    />
  );
};

const NewStop = () => {
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const trip = useTripsStore((state) => state.trips.find((item) => item.id === id));

  if (trip === undefined) {
    return <Redirect href="/" />;
  }

  const today = toIsoDate(new Date());
  const plannableDays = getTripDays(trip).filter((day) => day >= today);
  const startDate = date !== undefined && plannableDays.includes(date) ? date : plannableDays[0];

  if (startDate === undefined) {
    return <Redirect href={{ pathname: '/trip/[id]', params: { id: trip.id } }} />;
  }

  return <NewStopForm trip={trip} date={startDate} />;
};

export default NewStop;
