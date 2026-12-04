import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { maxContentWidth, spacing, typography, useTheme } from '@/shared/theme';
import { PillButton } from '@/shared/ui/PillButton';

import type { Coordinates } from '../../schema/stopSchema';
import { LocationPicker } from './components/LocationPicker';
import { StopFormFields } from './components/StopFormFields';
import type { StopFormState } from './hooks/useStopForm';
import { useStopLocation } from './hooks/useStopLocation';

type StopFormProps = {
  title: string;
  submitLabel: string;
  form: StopFormState;
  tripPlaces?: Coordinates[];
  onDeleteRequest?: () => void;
};

export const StopForm = ({
  title,
  submitLabel,
  form,
  tripPlaces = [],
  onDeleteRequest,
}: StopFormProps) => {
  const { t } = useTranslation('trips');
  const { colors } = useTheme();
  const { submit, close } = form;
  const location = useStopLocation(form, tripPlaces);
  const { pickingLocation, setPickingLocation, currentLocation, handleLocationPicked } = location;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
            {title}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('form.cancel')}
            hitSlop={spacing.md}
            onPress={close}>
            <Text style={[styles.cancel, { color: colors.accent }]}>{t('form.cancel')}</Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.form}>
          <StopFormFields form={form} location={location} onDeleteRequest={onDeleteRequest} />
        </ScrollView>

        <View style={styles.footer}>
          <PillButton label={submitLabel} onPress={submit} />
        </View>
      </KeyboardAvoidingView>

      <LocationPicker
        visible={pickingLocation}
        initialCoordinates={currentLocation}
        tripPlaces={tripPlaces}
        onConfirm={handleLocationPicked}
        onCancel={() => setPickingLocation(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  title: {
    ...typography.modalTitle,
  },
  cancel: {
    ...typography.largeSemibold,
  },
  form: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.xl,
  },
  footer: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    paddingTop: spacing.sm,
  },
});
