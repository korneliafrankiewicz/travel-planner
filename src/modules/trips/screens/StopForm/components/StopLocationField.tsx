import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing, typography, useTheme } from '@/shared/theme';
import { FormField } from '@/shared/ui/FormField';
import { PillButton } from '@/shared/ui/PillButton';

import type { StopLocationState } from '../hooks/useStopLocation';
import type { StopFormState } from '../hooks/useStopForm';
import { PlaceSearch } from './PlaceSearch';
import { StopLocationPreview } from './StopLocationPreview';

type StopLocationFieldProps = {
  form: StopFormState;
  location: StopLocationState;
};

export const StopLocationField = ({ form, location }: StopLocationFieldProps) => {
  const { t } = useTranslation('trips');
  const { colors } = useTheme();
  const { values, errors, setField } = form;
  const {
    canPickLocation,
    currentLocation,
    hasLocationText,
    searchNear,
    setPickingLocation,
    handlePlaceFound,
    handleLocationClear,
  } = location;

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textPrimary }]}>
        {t('stop.fields.location.label')}
      </Text>
      <Text style={[styles.hint, { color: colors.textSecondary }]}>
        {t('stop.fields.location.hint')}
      </Text>
      <PlaceSearch near={searchNear} onSelect={handlePlaceFound} />
      {canPickLocation && currentLocation !== null && (
        <StopLocationPreview coordinates={currentLocation} />
      )}
      {canPickLocation && (
        <PillButton
          variant="secondary"
          label={
            currentLocation !== null
              ? t('stop.fields.location.change')
              : t('stop.fields.location.choose')
          }
          onPress={() => setPickingLocation(true)}
        />
      )}
      <View style={styles.row}>
        <View style={styles.rowItem}>
          <FormField
            label={t('stop.fields.latitude.label')}
            placeholder={t('stop.fields.latitude.placeholder')}
            value={values.latitude}
            onChangeText={(value) => setField('latitude', value)}
            keyboardType="numbers-and-punctuation"
            autoCorrect={false}
            optional
            error={errors.latitude !== undefined ? t(errors.latitude) : undefined}
          />
        </View>
        <View style={styles.rowItem}>
          <FormField
            label={t('stop.fields.longitude.label')}
            placeholder={t('stop.fields.longitude.placeholder')}
            value={values.longitude}
            onChangeText={(value) => setField('longitude', value)}
            keyboardType="numbers-and-punctuation"
            autoCorrect={false}
            optional
            error={errors.longitude !== undefined ? t(errors.longitude) : undefined}
          />
        </View>
      </View>
      {hasLocationText && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('stop.fields.location.clear')}
          hitSlop={spacing.md}
          onPress={handleLocationClear}
          style={styles.clear}>
          <Text style={[styles.clearLabel, { color: colors.accent }]}>
            {t('stop.fields.location.clear')}
          </Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  field: {
    gap: spacing.sm,
  },
  label: {
    ...typography.bodySemibold,
  },
  hint: {
    ...typography.small,
  },
  clear: {
    alignSelf: 'flex-start',
  },
  clearLabel: {
    ...typography.smallSemibold,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rowItem: {
    flex: 1,
  },
});
