# Screens

What every screen of the app looks like, with the folder of the code that draws it. Screenshots are taken from the running app, so they show the real layout, colors and texts.

- **Taken on:** 4 December 2026, in the iOS Simulator (iPhone 17) with Expo Go (SDK 58), in English.
- **Data:** test data only (the sample trips, and a test account).
- **Themes:** each screen in dark and light, except where a note says only dark.
- **They do not update by themselves.** When a screen changes, take its screenshot again and replace the file in `docs/screens/`.

Not captured yet: Choose a new password, Check your email (after sending the Forgot password form), Remove PIN, Protect your trips (offered right after sign up), and the Set PIN, Unlock and sign-in screens in the light theme.

## Before sign in

Screens for someone who is logged out. Light theme screenshots are not taken yet, because the theme can only be changed after logging in.

### Welcome

The first screen when logged out: Log in and Create account. Code: `src/modules/auth/screens/Welcome`.

<img src="screens/20-welcome-dark.png" width="240" alt="Welcome, dark theme">

Dark theme only.

### Log in

Email, password, a link to reset the password and a link to sign up. Code: `src/modules/auth/screens/Login`.

<img src="screens/21-login-dark.png" width="240" alt="Log in, dark theme">

Dark theme only.

### Log in, validation errors

The form submitted empty. Code: `src/modules/auth/screens/Login`.

<img src="screens/21-login-error-dark.png" width="240" alt="Log in, validation errors, dark theme">

Dark theme only.

### Create account

Name, email, password with a strength meter, and the terms checkbox. Code: `src/modules/auth/screens/SignUp`.

<img src="screens/22-signup-dark.png" width="240" alt="Create account, dark theme">

Dark theme only.

### Create account, validation errors

The form submitted empty. The second image is the same state scrolled down, so the whole form and the button are visible. Code: `src/modules/auth/screens/SignUp`.

<img src="screens/22-signup-error-dark.png" width="240" alt="Create account, validation errors, dark theme"> <img src="screens/22b-signup-scrolled-dark.png" width="240" alt="Create account, validation errors, dark theme">

Dark theme only.

### Forgot password

Email and a request for a reset link. Code: `src/modules/auth/screens/ForgotPassword`.

<img src="screens/23-forgot-password-dark.png" width="240" alt="Forgot password, dark theme">

Dark theme only.

### Forgot password, validation error

The form submitted empty. Code: `src/modules/auth/screens/ForgotPassword`.

<img src="screens/23-forgot-password-error-dark.png" width="240" alt="Forgot password, validation error, dark theme">

Dark theme only.

## Trips

The Trips tab.

### Trips, Upcoming

Upcoming trips with a badge that says in how many days each one starts, and the New trip button. Code: `src/modules/trips/screens/TripList`.

| Dark | Light |
| --- | --- |
| <img src="screens/01-trips-upcoming-dark.png" width="240" alt="Trips, Upcoming, dark theme"> | <img src="screens/01-trips-upcoming-light.png" width="240" alt="Trips, Upcoming, light theme"> |

### Trips, Past

Past trips. The test account has one, so the empty state is not shown. Code: `src/modules/trips/screens/TripList`.

| Dark | Light |
| --- | --- |
| <img src="screens/02-trips-past-dark.png" width="240" alt="Trips, Past, dark theme"> | <img src="screens/02-trips-past-light.png" width="240" alt="Trips, Past, light theme"> |

## Trip details

One screen, shown at three scroll positions, and a trip without stops.

### Trip details, top

Title, place, dates, number of days and stops, and the back, edit and delete buttons. Code: `src/modules/trips/screens/TripDetails`.

| Dark | Light |
| --- | --- |
| <img src="screens/03a-trip-details-top-dark.png" width="240" alt="Trip details, top, dark theme"> | <img src="screens/03a-trip-details-top-light.png" width="240" alt="Trip details, top, light theme"> |

### Trip details, itinerary

A card for each day with its stops (type icon, times, duration), a button to add a stop, and a collapsible route on the map. Code: `src/modules/trips/screens/TripDetails`.

| Dark | Light |
| --- | --- |
| <img src="screens/03b-trip-details-itinerary-dark.png" width="240" alt="Trip details, itinerary, dark theme"> | <img src="screens/03b-trip-details-itinerary-light.png" width="240" alt="Trip details, itinerary, light theme"> |

### Trip details, map

The map of the stops and the Open in Google Maps button. Code: `src/modules/trips/screens/TripDetails`.

| Dark | Light |
| --- | --- |
| <img src="screens/03c-trip-details-map-dark.png" width="240" alt="Trip details, map, dark theme"> | <img src="screens/03c-trip-details-map-light.png" width="240" alt="Trip details, map, light theme"> |

### Trip details, no stops

A trip with 0 stops. Code: `src/modules/trips/screens/TripDetails`.

| Dark | Light |
| --- | --- |
| <img src="screens/04-trip-details-empty-dark.png" width="240" alt="Trip details, no stops, dark theme"> | <img src="screens/04-trip-details-empty-light.png" width="240" alt="Trip details, no stops, light theme"> |

## Trip and stop forms

New and edit forms, with the validation errors of an empty submit.

### New trip

Title, place, date range and notes. Code: `src/modules/trips/screens/NewTrip`.

| Dark | Light |
| --- | --- |
| <img src="screens/05-new-trip-dark.png" width="240" alt="New trip, dark theme"> | <img src="screens/05-new-trip-light.png" width="240" alt="New trip, light theme"> |

### New trip, validation errors

Enter a trip title, and Select a start and an end date. Code: `src/modules/trips/screens/NewTrip`.

| Dark | Light |
| --- | --- |
| <img src="screens/05-new-trip-error-dark.png" width="240" alt="New trip, validation errors, dark theme"> | <img src="screens/05-new-trip-error-light.png" width="240" alt="New trip, validation errors, light theme"> |

### Edit trip

The same form filled in with an existing trip. Code: `src/modules/trips/screens/EditTrip`.

| Dark | Light |
| --- | --- |
| <img src="screens/06-edit-trip-dark.png" width="240" alt="Edit trip, dark theme"> | <img src="screens/06-edit-trip-light.png" width="240" alt="Edit trip, light theme"> |

### New stop

Title, type, times and location. Code: `src/modules/trips/screens/NewStop`.

| Dark | Light |
| --- | --- |
| <img src="screens/07-new-stop-dark.png" width="240" alt="New stop, dark theme"> | <img src="screens/07-new-stop-light.png" width="240" alt="New stop, light theme"> |

### New stop, validation error

Enter a title. Code: `src/modules/trips/screens/NewStop`.

| Dark | Light |
| --- | --- |
| <img src="screens/07-new-stop-error-dark.png" width="240" alt="New stop, validation error, dark theme"> | <img src="screens/07-new-stop-error-light.png" width="240" alt="New stop, validation error, light theme"> |

### Edit stop

The same form filled in with an existing stop. Code: `src/modules/trips/screens/EditStop`.

| Dark | Light |
| --- | --- |
| <img src="screens/08-edit-stop-dark.png" width="240" alt="Edit stop, dark theme"> | <img src="screens/08-edit-stop-light.png" width="240" alt="Edit stop, light theme"> |

## Profile and settings

### Profile

The account and trip statistics. Code: `src/modules/profile/screens/Profile`.

| Dark | Light |
| --- | --- |
| <img src="screens/09-profile-dark.png" width="240" alt="Profile, dark theme"> | <img src="screens/09-profile-light.png" width="240" alt="Profile, light theme"> |

### Settings, top

The profile card, the theme (Light, Dark) and the language (Polski, English). Code: `src/modules/settings/screens/Settings`.

| Dark | Light |
| --- | --- |
| <img src="screens/10-settings-top-dark.png" width="240" alt="Settings, top, dark theme"> | <img src="screens/10-settings-top-light.png" width="240" alt="Settings, top, light theme"> |

### Settings, security and account

PIN lock, Change PIN, Biometric unlock, Lock after, Log out, Delete account and the Developer section (development builds only). Code: `src/modules/settings/screens/Settings`.

| Dark | Light |
| --- | --- |
| <img src="screens/11-settings-security-account-dark.png" width="240" alt="Settings, security and account, dark theme"> | <img src="screens/11-settings-security-account-light.png" width="240" alt="Settings, security and account, light theme"> |

## PIN lock

These screenshots include the phone frame, and the blue button in the corner belongs to Expo Go, not to the app.

### Unlock

Shown when the app opens and a PIN is set: the keypad, six dots and the Forgot your PIN? link. Code: `src/modules/auth/screens/UnlockPin`.

<img src="screens/25-unlock-dark.png" width="240" alt="Unlock, dark theme">

Dark theme only.

### Set a PIN

Choose a 6-digit PIN. Opened from Settings. Code: `src/modules/auth/screens/SetPin`.

<img src="screens/26-set-pin-dark.png" width="240" alt="Set a PIN, dark theme">

Dark theme only.

### Change PIN, current PIN

The current PIN is asked before a new one can be chosen. Code: `src/modules/auth/screens/SetPin`.

<img src="screens/27-change-pin-dark.png" width="240" alt="Change PIN, current PIN, dark theme">

Dark theme only.

### Confirm your PIN

The PIN entered again. The filled dots show progress, here 5 of 6. Code: `src/modules/auth/screens/SetPin`.

<img src="screens/28-confirm-pin-dark.png" width="240" alt="Confirm your PIN, dark theme">

Dark theme only.

## Dialogs and sheets

Layers over the Settings screen.

### Lock after

The sheet for choosing how long the app waits before it asks for the PIN again. Code: `src/shared/ui/OptionSheet`.

| Dark | Light |
| --- | --- |
| <img src="screens/12-lock-after-sheet-dark.png" width="240" alt="Lock after, dark theme"> | <img src="screens/12-lock-after-sheet-light.png" width="240" alt="Lock after, light theme"> |

### Log out

The confirmation dialog. Code: `src/shared/ui/ConfirmDialog`.

| Dark | Light |
| --- | --- |
| <img src="screens/13-logout-dialog-dark.png" width="240" alt="Log out, dark theme"> | <img src="screens/13-logout-dialog-light.png" width="240" alt="Log out, light theme"> |

## Visual issues seen in these screenshots

Noted on 4 December 2026. Check whether they still apply before acting on them.

- **Light theme, status bar.** On the trip details, Settings (scrolled) and Profile screens the clock, Wi-Fi and battery are white on the light background and almost invisible. The status bar style does not follow the theme after navigating.
- **Edit trip, date range.** In the calendar the middle days of the range are square, lime blocks while the first and last day are round. This may be intended, but it looks inconsistent.
- **Stop forms.** The forms are long and scroll, and the location fields sit below the floating save button.
- **Create account, errors.** With all errors visible the page is longer than the screen, and the Create account button is cut off at the bottom edge until the page is scrolled.
