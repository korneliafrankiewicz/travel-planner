import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { radius, spacing, typography, useTheme } from '@/shared/theme';
import { FormField } from '@/shared/ui/FormField';
import { SegmentedControl, type SegmentedOption } from '@/shared/ui/SegmentedControl';

import type { StopType } from '../../../schema/stopSchema';
import type { StopFormState } from '../hooks/useStopForm';
import type { StopLocationState } from '../hooks/useStopLocation';
import { formatTimeInput } from '../utils/timeInput';
import { DayChips } from './DayChips';
import { StopLocationField } from './StopLocationField';

type StopFormFieldsProps = {
  form: StopFormState;
  location: StopLocationState;
  onDeleteRequest?: () => void;
};

export const StopFormFields = ({ form, location, onDeleteRequest }: StopFormFieldsProps) => {
  const { t, i18n } = useTranslation('trips');
  const { colors } = useTheme();
  const { values, errors, days, setField } = form;

  const typeOptions: SegmentedOption<StopType>[] = [
    { value: 'lodging', label: t('stop.types.lodging') },
    { value: 'meal', label: t('stop.types.meal') },
    { value: 'attraction', label: t('stop.types.attraction') },
    { value: 'other', label: t('stop.types.other') },
  ];

  return (
    <>
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textPrimary }]}>
        {t('stop.fields.type.label')}
      </Text>
      <SegmentedControl
        label={t('stop.fields.type.label')}
        options={typeOptions}
        value={values.type}
        onChange={(type) => setField('type', type)}
      />
    </View>

    <FormField
      label={t('stop.fields.title.label')}
      placeholder={t('stop.fields.title.placeholder')}
      value={values.title}
      onChangeText={(value) => setField('title', value)}
      error={errors.title !== undefined ? t(errors.title) : undefined}
    />

    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textPrimary }]}>
        {t('stop.fields.day.label')}
      </Text>
      <DayChips
        days={days}
        value={values.date}
        onChange={(date) => setField('date', date)}
        language={i18n.language}
      />
      {errors.date !== undefined && (
        <Text style={[styles.error, { color: colors.danger }]}>{t(errors.date)}</Text>
      )}
    </View>

    <View style={styles.row}>
      <View style={styles.rowItem}>
        <FormField
          label={t('stop.fields.startTime.label')}
          placeholder={t('stop.fields.startTime.placeholder')}
          value={values.startTime}
          onChangeText={(value) => setField('startTime', formatTimeInput(value))}
          keyboardType="number-pad"
          maxLength={5}
          autoCorrect={false}
          error={errors.startTime !== undefined ? t(errors.startTime) : undefined}
        />
      </View>
      <View style={styles.rowItem}>
        <FormField
          label={t('stop.fields.duration.label')}
          placeholder={t('stop.fields.duration.placeholder')}
          value={values.duration}
          onChangeText={(value) => setField('duration', value.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={4}
          autoCorrect={false}
          error={errors.duration !== undefined ? t(errors.duration) : undefined}
        />
      </View>
    </View>

    <FormField
      label={t('form.fields.notes.label')}
      placeholder={t('form.fields.notes.placeholder')}
      value={values.notes}
      onChangeText={(value) => setField('notes', value)}
      optional
      multiline
    />
    <StopLocationField form={form} location={location} />
    <FormField
      label={t('stop.fields.url.label')}
      placeholder={t('stop.fields.url.placeholder')}
      value={values.url}
      onChangeText={(value) => setField('url', value)}
      keyboardType="url"
      autoCapitalize="none"
      autoCorrect={false}
      optional
      error={errors.url !== undefined ? t(errors.url) : undefined}
    />

    {onDeleteRequest !== undefined && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('stop.delete')}
        onPress={onDeleteRequest}
        style={({ pressed }) => [
          styles.deleteButton,
          { borderColor: colors.danger },
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.deleteLabel, { color: colors.danger }]}>{t('stop.delete')}</Text>
      </Pressable>
    )}
    </>
  );
};

const styles = StyleSheet.create({
  field: {
    gap: spacing.sm,
  },
  label: {
    ...typography.bodySemibold,
  },
  error: {
    ...typography.footnote,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rowItem: {
    flex: 1,
  },
  deleteButton: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteLabel: {
    ...typography.bodyBold,
  },
  pressed: {
    opacity: 0.8,
  },
});
