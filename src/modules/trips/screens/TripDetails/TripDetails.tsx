import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { maxContentWidth, spacing, useTheme } from '@/shared/theme';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';

import { useStopCount, useStopsStore } from '../../store/stopsStore';
import { useTripsStore } from '../../store/tripsStore';
import { ItinerarySection } from './components/ItinerarySection';
import { MapSection } from './components/MapSection';
import { TripDetailsHeader } from './components/TripDetailsHeader';
import { TripNotes } from './components/TripNotes';
import { TripSummary } from './components/TripSummary';
import { getGoogleMapsSearchUrl } from './utils/maps';
import { getStopMarkers } from './utils/mapMarkers';

const TripDetails = () => {
  const { t } = useTranslation('trips');
  const { colors } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const trip = useTripsStore((state) => state.trips.find((item) => item.id === id));
  const deleteTrip = useTripsStore((state) => state.deleteTrip);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Keep showing the last known trip while the screen animates away after a delete,
  // instead of flashing an empty screen.
  const [lastTrip, setLastTrip] = useState(trip);
  if (trip !== undefined && trip !== lastTrip) {
    setLastTrip(trip);
  }
  const shownTrip = trip ?? lastTrip;
  const stopCount = useStopCount(shownTrip?.id ?? '');
  const allStops = useStopsStore((state) => state.stops);

  if (shownTrip === undefined) {
    return <Redirect href="/" />;
  }

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleEdit = () =>
    router.push({ pathname: '/trip/[id]/edit', params: { id: shownTrip.id } });

  const handleDelete = () => {
    setConfirmingDelete(false);
    deleteTrip(shownTrip.id);
    goBack();
  };

  const handleOpenMaps = () => {
    const query = shownTrip.destination !== '' ? shownTrip.destination : shownTrip.title;
    // TODO: show a message to the user when the link cannot be opened.
    Linking.openURL(getGoogleMapsSearchUrl(query)).catch(() => {});
  };

  const markers = getStopMarkers(
    shownTrip,
    allStops.filter((stop) => stop.tripId === shownTrip.id),
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <TripDetailsHeader
        onBack={goBack}
        onEdit={handleEdit}
        onDelete={() => setConfirmingDelete(true)}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <TripSummary trip={shownTrip} stopCount={stopCount} />

        {shownTrip.notes !== '' && <TripNotes notes={shownTrip.notes} />}

        <ItinerarySection trip={shownTrip} />

        <MapSection
          destination={shownTrip.destination}
          markers={markers}
          onMarkerPress={(stopId) =>
            router.push({
              pathname: '/trip/[id]/stops/[stopId]',
              params: { id: shownTrip.id, stopId },
            })
          }
          onOpenMaps={handleOpenMaps}
        />
      </ScrollView>

      <ConfirmDialog
        visible={confirmingDelete}
        title={t('delete.title')}
        message={t('delete.message', { title: shownTrip.title })}
        confirmLabel={t('delete.confirm')}
        cancelLabel={t('form.cancel')}
        onConfirm={handleDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </SafeAreaView>
  );
};

export default TripDetails;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.xl,
  },
});
