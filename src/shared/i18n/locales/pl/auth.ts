import type { auth as en } from '../en/auth';
import type { Translations } from '../../types';

export const auth: Translations<typeof en> = {
  checkingSession: 'Sprawdzam Twoją sesję…',
  welcome: {
    title: 'Planuj podróże dzień po dniu',
    subtitle: 'Mapy, trasy i miejsca dla każdego punktu, wszystko w jednym miejscu.',
    logIn: 'Zaloguj się',
    createAccount: 'Załóż konto',
  },
  logIn: {
    title: 'Witaj ponownie',
    subtitle: 'Zaloguj się, aby dalej planować swoje podróże.',
    submit: 'Zaloguj się',
    submitting: 'Logowanie…',
    forgotPassword: 'Nie pamiętasz hasła?',
    noAccount: 'Nie masz jeszcze konta?',
    createOne: 'Załóż je',
  },
  signUp: {
    title: 'Załóż konto',
    subtitle: 'To zajmie tylko chwilę.',
    submit: 'Załóż konto',
    submitting: 'Zakładanie konta…',
    haveAccount: 'Masz już konto?',
    logIn: 'Zaloguj się',
    terms: 'Akceptuję Regulamin i Politykę prywatności',
  },
  forgotPassword: {
    title: 'Zresetuj hasło',
    subtitle: 'Podaj swój adres e-mail, a wyślemy Ci link do zresetowania hasła.',
    submit: 'Wyślij link',
    submitting: 'Wysyłanie…',
    sentTitle: 'Sprawdź skrzynkę',
    sentMessage:
      'Jeśli istnieje konto dla adresu {{email}}, wysłaliśmy link do zresetowania hasła.',
    backToLogIn: 'Wróć do logowania',
  },
  resetPassword: {
    title: 'Wybierz nowe hasło',
    subtitle: 'Wybierz nowe hasło do swojego konta.',
    submit: 'Zapisz hasło',
    submitting: 'Zapisywanie…',
    successTitle: 'Hasło zostało zmienione',
    successMessage: 'Możesz teraz zalogować się nowym hasłem.',
    logIn: 'Zaloguj się',
    invalidTitle: 'Ten link jest nieprawidłowy',
    invalidMessage: 'Brakuje linku do zresetowania hasła lub jest niekompletny. Poproś o nowy.',
    requestNew: 'Poproś o nowy link',
    linkNotWorking: 'Link nie działa?',
    newOne: 'Poproś o nowy',
  },
  protect: {
    title: 'Chroń swoje podróże',
    subtitle: 'Ustaw 6-cyfrowy PIN, którym odblokujesz aplikację po jej otwarciu.',
    setPin: 'Ustaw PIN',
    notNow: 'Nie teraz',
  },
  pin: {
    set: {
      title: 'Ustaw PIN',
      subtitle: 'Wybierz 6-cyfrowy PIN, którym odblokujesz aplikację po jej otwarciu.',
      confirmTitle: 'Potwierdź PIN',
      confirmSubtitle: 'Wpisz ten sam PIN jeszcze raz.',
    },
    change: {
      currentTitle: 'Wpisz obecny PIN',
      currentSubtitle: 'Potrzebujemy go, zanim wybierzesz nowy.',
      newTitle: 'Wybierz nowy PIN',
    },
    remove: {
      title: 'Usuń PIN',
      subtitle: 'Wpisz PIN, aby wyłączyć blokadę.',
    },
    unlock: {
      title: 'Wpisz PIN',
      subtitle: 'Odblokuj aplikację, aby zobaczyć swoje podróże.',
      forgot: 'Nie pamiętasz PIN-u?',
      forgotConfirm: {
        title: 'Wylogować się?',
        message:
          'Zalogujesz się ponownie za pomocą adresu e-mail i hasła. Twoje podróże zostają na tym urządzeniu.',
        confirm: 'Wyloguj się',
        cancel: 'Anuluj',
      },
    },
    biometric: {
      prompt: 'Odblokuj aplikację',
      enablePrompt: 'Potwierdź, aby włączyć odblokowanie biometryczne',
      cancel: 'Użyj PIN-u',
      useButton: 'Odblokuj biometrią',
      errors: {
        notRecognized:
          'Face ID lub odcisk palca nie został rozpoznany. Spróbuj ponownie albo użyj PIN-u.',
        lockedOut:
          'Zbyt wiele prób. Użyj PIN-u albo najpierw odblokuj urządzenie jego kodem.',
        unavailable: 'Nie można teraz użyć biometrii. Użyj PIN-u.',
      },
    },
    errors: {
      mismatch: 'PIN-y nie są takie same. Zacznij od nowa.',
      wrong: 'Zły PIN',
      wrongWithAttempts_one: 'Zły PIN. Zostaje {{count}} próba przed wylogowaniem.',
      wrongWithAttempts_few: 'Zły PIN. Zostają {{count}} próby przed wylogowaniem.',
      wrongWithAttempts_many: 'Zły PIN. Zostaje {{count}} prób przed wylogowaniem.',
      wrongWithAttempts_other: 'Zły PIN. Zostaje {{count}} próby przed wylogowaniem.',
      waiting: 'Zbyt wiele błędnych prób. Spróbuj ponownie za {{time}}.',
      saveFailed: 'Nie udało się zapisać PIN-u. Spróbuj ponownie.',
      unsupported: 'PIN nie jest dostępny na tym urządzeniu.',
    },
    keypad: {
      label: 'Klawiatura PIN',
      delete: 'Usuń ostatnią cyfrę',
      progress: 'Wpisano {{count}} z {{total}} cyfr',
    },
  },
  fields: {
    name: {
      label: 'Imię',
      placeholder: 'Twoje imię',
    },
    email: {
      label: 'E-mail',
      placeholder: 'ty@example.com',
    },
    password: {
      label: 'Hasło',
      show: 'Pokaż hasło',
      hide: 'Ukryj hasło',
    },
    confirmPassword: {
      label: 'Powtórz hasło',
    },
    newPassword: {
      label: 'Nowe hasło',
    },
  },
  strength: {
    label: 'Siła hasła',
    weak: 'Słabe',
    fair: 'Średnie',
    strong: 'Mocne',
    hint: 'Użyj co najmniej 8 znaków, w tym liter i cyfr.',
  },
  errors: {
    nameRequired: 'Podaj swoje imię',
    emailRequired: 'Podaj adres e-mail',
    emailInvalid: 'Podaj prawidłowy adres e-mail',
    passwordRequired: 'Podaj hasło',
    passwordTooShort: 'Użyj co najmniej 8 znaków',
    passwordTooLong: 'Użyj co najwyżej 128 znaków',
    passwordTooWeak: 'Użyj liter i cyfr',
    passwordsDoNotMatch: 'Hasła nie są takie same',
    termsRequired: 'Zaakceptuj regulamin, aby założyć konto',
  },
  formErrors: {
    invalidCredentials: 'Nieprawidłowy e-mail lub hasło',
    emailTaken: 'Konto z tym adresem e-mail już istnieje',
    network: 'Nie udało się połączyć z serwerem. Sprawdź połączenie i spróbuj ponownie.',
    invalidResetToken: 'Ten link wygasł lub został już użyty. Poproś o nowy.',
    rateLimited: 'Zbyt wiele prób. Odczekaj minutę i spróbuj ponownie.',
    unknown: 'Coś poszło nie tak. Spróbuj ponownie.',
  },
};
