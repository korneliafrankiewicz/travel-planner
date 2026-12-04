import type { settings as en } from '../en/settings';
import type { Translations } from '../../types';

export const settings: Translations<typeof en> = {
  screenTitle: 'Ustawienia',
  sections: {
    appearance: 'Wygląd',
    security: 'Zabezpieczenia',
    sync: 'Synchronizacja',
    account: 'Konto',
    developer: 'Deweloper',
  },
  theme: {
    title: 'Motyw',
    options: {
      light: 'Jasny',
      dark: 'Ciemny',
    },
  },
  language: {
    title: 'Język',
    options: {
      pl: 'Polski',
      en: 'English',
    },
  },
  security: {
    pinLock: {
      title: 'Blokada PIN-em',
    },
    biometric: {
      title: 'Odblokowanie biometryczne',
    },
    changePin: {
      title: 'Zmień PIN',
      needsPin: 'Najpierw włącz blokadę PIN-em',
    },
    lockAfter: {
      title: 'Blokuj po',
      needsPin: 'Najpierw włącz blokadę PIN-em',
      close: 'Zamknij',
      options: {
        immediately: 'Natychmiast',
        fiveMinutes: '5 minut',
        tenMinutes: '10 minut',
        fifteenMinutes: '15 minut',
        appStart: 'Tylko po uruchomieniu aplikacji',
      },
    },
    dialog: {
      close: 'OK',
      pinUnavailable: {
        title: 'Blokada PIN-em jest niedostępna',
        message: 'To urządzenie nie potrafi bezpiecznie przechować PIN-u, więc nie można tu włączyć blokady.',
      },
      biometricNeedsPin: {
        title: 'Najpierw włącz blokadę PIN-em',
        message:
          'Odblokowanie biometryczne działa razem z PIN-em. PIN jest potrzebny, gdy Face ID lub odcisk palca nie zadziała.',
      },
      biometricNoHardware: {
        title: 'Biometria jest niedostępna',
        message:
          'To urządzenie nie ma czytnika Face ID ani odcisków palców, więc nie można użyć odblokowania biometrycznego.',
      },
      biometricNotEnrolled: {
        title: 'Biometria nie jest skonfigurowana',
        message:
          'Skonfiguruj Face ID lub odcisk palca w ustawieniach urządzenia, a potem wróć i włącz tę opcję.',
      },
      biometricNotRecognized: {
        title: 'Nie rozpoznano',
        message:
          'Face ID lub odcisk palca nie został rozpoznany, więc odblokowanie biometryczne nie zostało włączone. Spróbuj ponownie.',
      },
      biometricLockedOut: {
        title: 'Biometria jest zablokowana',
        message:
          'Było zbyt wiele nieudanych prób. Odblokuj urządzenie raz jego kodem, a potem spróbuj ponownie.',
      },
      biometricFailed: {
        title: 'Nie można użyć biometrii',
        message:
          'Urządzenie nie przyjęło żądania, więc odblokowanie biometryczne nie zostało włączone. Spróbuj ponownie. Powód: {{code}}',
      },
    },
  },
  account: {
    logOut: {
      title: 'Wyloguj się',
      confirm: {
        title: 'Wylogować się?',
        message: 'Aby korzystać z aplikacji, trzeba będzie zalogować się ponownie. Twoje podróże zostają na tym urządzeniu.',
        confirm: 'Wyloguj się',
        cancel: 'Anuluj',
      },
    },
    deleteAccount: {
      title: 'Usuń konto',
      dialog: {
        title: 'Usunąć konto?',
        message:
          'To trwale usunie Twoje konto oraz wszystkie podróże i przystanki, a także PIN z tego urządzenia. Nie można tego cofnąć. Aby potwierdzić, wpisz hasło.',
        password: 'Hasło',
        confirm: 'Usuń wszystko',
        confirming: 'Usuwanie…',
        cancel: 'Anuluj',
        errors: {
          required: 'Wpisz hasło',
          invalidCredentials: 'Nieprawidłowe hasło',
          rateLimited: 'Zbyt wiele prób. Odczekaj minutę i spróbuj ponownie.',
          network: 'Nie można połączyć się z serwerem. Sprawdź połączenie i spróbuj ponownie.',
          unknown: 'Coś poszło nie tak. Spróbuj ponownie.',
        },
      },
    },
  },
  sync: {
    title: 'Synchronizuj podróże',
    status: {
      notSynced: 'Jeszcze nie zsynchronizowano',
      syncing: 'Synchronizacja…',
      synced: 'Zsynchronizowano o {{time}}',
      offline: 'Brak połączenia',
      retrying: 'Spróbuję ponownie za chwilę',
      waiting_one: '{{count}} zmiana czeka',
      waiting_few: '{{count}} zmiany czekają',
      waiting_many: '{{count}} zmian czeka',
      waiting_other: '{{count}} zmiany czeka',
      failed_one: 'Nie udało się zapisać {{count}} zmiany',
      failed_few: 'Nie udało się zapisać {{count}} zmian',
      failed_many: 'Nie udało się zapisać {{count}} zmian',
      failed_other: 'Nie udało się zapisać {{count}} zmiany',
    },
  },
  developer: {
    resetSampleData: {
      title: 'Przywróć dane przykładowe',
      hint: 'Przywróć przykładowe podróże',
      done: 'Przywrócono dane przykładowe',
      confirm: {
        title: 'Przywrócić dane przykładowe?',
        message: 'Wszystkie podróże i punkty na tym urządzeniu zostaną zastąpione przykładowymi podróżami (Lizbona i Tatry). Tej operacji nie można cofnąć.',
        confirm: 'Przywróć',
        cancel: 'Anuluj',
      },
    },
  },
};
