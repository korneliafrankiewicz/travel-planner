import { useTranslation } from 'react-i18next';

import { LOCK_AFTER_VALUES } from '@/shared/auth/pinLockAfter';
import { MessageDialog } from '@/shared/ui/MessageDialog';
import { OptionSheet } from '@/shared/ui/OptionSheet';

import { useSecuritySettings, type SecurityDialog } from '../hooks/useSecuritySettings';
import { SettingsRow } from './SettingsRow';
import { SettingsSection } from './SettingsSection';
import { SettingsSwitchRow } from './SettingsSwitchRow';

// The Security part of Settings: the PIN lock and biometric unlock switches and Change PIN.
export const SecuritySection = () => {
  const { t } = useTranslation('settings');
  const {
    pinOn,
    biometricEnabled,
    lockAfter,
    lockAfterOpen,
    openLockAfter,
    closeLockAfter,
    chooseLockAfter,
    togglePin,
    changePin,
    toggleBiometric,
    dialog,
    closeDialog,
  } = useSecuritySettings();

  const dialogCopy = ({ key, code }: SecurityDialog) => {
    switch (key) {
      case 'pinUnavailable':
        return {
          title: t('security.dialog.pinUnavailable.title'),
          message: t('security.dialog.pinUnavailable.message'),
        };
      case 'biometricNeedsPin':
        return {
          title: t('security.dialog.biometricNeedsPin.title'),
          message: t('security.dialog.biometricNeedsPin.message'),
        };
      case 'biometricNoHardware':
        return {
          title: t('security.dialog.biometricNoHardware.title'),
          message: t('security.dialog.biometricNoHardware.message'),
        };
      case 'biometricNotEnrolled':
        return {
          title: t('security.dialog.biometricNotEnrolled.title'),
          message: t('security.dialog.biometricNotEnrolled.message'),
        };
      case 'biometricNotRecognized':
        return {
          title: t('security.dialog.biometricNotRecognized.title'),
          message: t('security.dialog.biometricNotRecognized.message'),
        };
      case 'biometricLockedOut':
        return {
          title: t('security.dialog.biometricLockedOut.title'),
          message: t('security.dialog.biometricLockedOut.message'),
        };
      case 'biometricFailed':
        return {
          title: t('security.dialog.biometricFailed.title'),
          message: t('security.dialog.biometricFailed.message', { code: code ?? 'unknown' }),
        };
    }
  };
  // Nothing to say while the dialog is closed.
  const copy = dialog === null ? { title: '', message: '' } : dialogCopy(dialog);

  // The dialog is outside the section: the section puts a divider before each of its children.
  return (
    <>
      <SettingsSection title={t('sections.security')}>
        <SettingsSwitchRow
          title={t('security.pinLock.title')}
          checked={pinOn}
          onPress={togglePin}
        />
        <SettingsRow
          title={t('security.changePin.title')}
          hint={pinOn ? undefined : t('security.changePin.needsPin')}
          disabled={!pinOn}
          onPress={changePin}
        />
        <SettingsSwitchRow
          title={t('security.biometric.title')}
          checked={biometricEnabled}
          onPress={() => void toggleBiometric()}
        />
        <SettingsRow
          title={t('security.lockAfter.title')}
          hint={
            pinOn
              ? t(`security.lockAfter.options.${lockAfter}`)
              : t('security.lockAfter.needsPin')
          }
          disabled={!pinOn}
          onPress={openLockAfter}
        />
      </SettingsSection>

      <OptionSheet
        visible={lockAfterOpen}
        title={t('security.lockAfter.title')}
        options={LOCK_AFTER_VALUES.map((value) => ({
          value,
          label: t(`security.lockAfter.options.${value}`),
        }))}
        value={lockAfter}
        closeLabel={t('security.lockAfter.close')}
        onSelect={chooseLockAfter}
        onClose={closeLockAfter}
      />

      <MessageDialog
        visible={dialog !== null}
        title={copy.title}
        message={copy.message}
        closeLabel={t('security.dialog.close')}
        onClose={closeDialog}
      />
    </>
  );
};
