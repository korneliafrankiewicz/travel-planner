export const settings = {
  screenTitle: 'Settings',
  sections: {
    appearance: 'Appearance',
    security: 'Security',
    account: 'Account',
    developer: 'Developer',
  },
  theme: {
    title: 'Theme',
    options: {
      light: 'Light',
      dark: 'Dark',
    },
  },
  language: {
    title: 'Language',
    // Language names are always shown in their own language, in every locale.
    options: {
      pl: 'Polski',
      en: 'English',
    },
  },
  security: {
    pinLock: {
      title: 'PIN lock',
    },
    biometric: {
      title: 'Biometric unlock',
    },
    changePin: {
      title: 'Change PIN',
      needsPin: 'Turn on the PIN lock first',
    },
    lockAfter: {
      title: 'Lock after',
      needsPin: 'Turn on the PIN lock first',
      close: 'Close',
      options: {
        immediately: 'Immediately',
        fiveMinutes: '5 minutes',
        tenMinutes: '10 minutes',
        fifteenMinutes: '15 minutes',
        appStart: 'Only when the app starts',
      },
    },
    // Shown when a switch cannot do what it was asked to, and says why.
    dialog: {
      close: 'OK',
      pinUnavailable: {
        title: 'PIN lock is not available',
        message: 'This device cannot keep a PIN safely, so the lock cannot be turned on here.',
      },
      biometricNeedsPin: {
        title: 'Turn on the PIN lock first',
        message:
          'Biometric unlock works together with your PIN. The PIN is what you use when Face ID or your fingerprint does not work.',
      },
      biometricNoHardware: {
        title: 'Biometrics are not available',
        message: 'This device has no Face ID or fingerprint sensor, so biometric unlock cannot be used.',
      },
      biometricNotEnrolled: {
        title: 'Biometrics are not set up',
        message:
          'Set up Face ID or a fingerprint in your device settings, then come back and turn this on.',
      },
      biometricNotRecognized: {
        title: 'Not recognized',
        message:
          'Face ID or your fingerprint was not recognized, so biometric unlock was not turned on. Try again.',
      },
      biometricLockedOut: {
        title: 'Biometrics are locked',
        message:
          'There were too many failed tries. Unlock the device once with its passcode, then try again.',
      },
      biometricFailed: {
        title: 'Biometrics could not be used',
        message:
          'The device did not accept the request, so biometric unlock was not turned on. Try again. Reason: {{code}}',
      },
    },
  },
  account: {
    logOut: {
      title: 'Log out',
      confirm: {
        title: 'Log out?',
        message: 'You will need to log in again to use the app. Your trips stay on this device.',
        confirm: 'Log out',
        cancel: 'Cancel',
      },
    },
    deleteAccount: {
      title: 'Delete account',
      dialog: {
        title: 'Delete your account?',
        message:
          'This permanently deletes your account and all your trips and stops, and removes your PIN from this device. It cannot be undone. Enter your password to confirm.',
        password: 'Password',
        confirm: 'Delete everything',
        confirming: 'Deleting…',
        cancel: 'Cancel',
        errors: {
          required: 'Enter your password',
          invalidCredentials: 'Wrong password',
          rateLimited: 'Too many attempts. Wait a minute and try again.',
          network: 'Could not reach the server. Check your connection and try again.',
          unknown: 'Something went wrong. Please try again.',
        },
      },
    },
  },
  developer: {
    resetSampleData: {
      title: 'Reset sample data',
      hint: 'Restore the sample trips',
      done: 'Sample data restored',
      confirm: {
        title: 'Reset sample data?',
        message: 'All trips and stops on this device will be replaced by the sample trips (Lisbon and the Tatra Mountains). This cannot be undone.',
        confirm: 'Reset',
        cancel: 'Cancel',
      },
    },
  },
} as const;
