# Authentication

Log in, sign up, password reset and a PIN lock. The screens, the session handling and the secure storage of the
token are real. The part that talks to a server is chosen by one setting: the **real back end** in
`server/` ([Back end](backend.md)), or a **stand-in** that runs inside the app so it can be tried
without a server.

## What the user sees

```
Launch → splash → "Checking your session…" spinner
            ├─ logged in   → (PIN set: the lock, see "The PIN lock") → the app (Trips, Settings, ...)
            ├─ signed up   → "Protect your trips" (set a PIN, or Not now) → the app
            └─ logged out  → Welcome → Log in ↔ Create account
                                          └─ Forgot password → "Check your email"
                                                  └─ (link in the email) → Choose a new password
```

| Screen | Route | What it does |
| --- | --- | --- |
| Welcome | `/welcome` | The first screen when logged out: **Log in** and **Create account** |
| Log in | `/login` | Email and password, a link to reset the password, a link to sign up |
| Create account | `/sign-up` | Name, email, password (with a strength meter), confirmation, terms |
| Forgot password | `/forgot-password` | Email, then a "Check your email" confirmation |
| Choose a new password | `/reset-password?token=...` | Opened by the link in the reset email: new password, confirmation |
| Protect your trips | `/protect` | Shown once, right after **sign up**: **Set a PIN** or **Not now** |
| Unlock | (not a route: a full-screen modal, `LockModal`) | Shown while the app is locked: the 6-digit PIN |
| Set, change or remove the PIN | `/set-pin?mode=change` (or `remove`; none means set) | Opened from **Settings > Security** |

Every button that sends a request shows a **spinner**, ignores more taps and locks the fields
until the answer comes. Errors that belong to one field show under it. Errors of the whole form
(wrong password, no connection) show in a box that screen readers announce.

**Settings > Account > Log out** asks for confirmation and then logs out. Trips and stops stay on
the device; they are not tied to an account until there is a back end.

## How it works

| Part | File |
| --- | --- |
| The interface the app needs from a back end | `src/shared/auth/types.ts` (`AuthService`) |
| The stand-in | `src/shared/auth/fakeAuthService.ts` |
| The one place that picks the service | `src/shared/auth/authService.ts` |
| Where the token is kept | `src/shared/auth/tokenStorage.ts` |
| The state of the session | `src/shared/auth/sessionStore.ts` |
| The screens | `src/modules/auth/screens/*` |
| Checking forms | `src/modules/auth/schema/authSchemas.ts` |

### The state of the session

`useSessionStore` has a `status`:

- `loading`: the app has just started and the saved session has not been checked.
- `signedOut`: nobody is logged in.
- `signedIn`: someone is, and `user` holds their `id`, `name` and `email`.

When the app starts, `restore()` reads the saved token, asks the service who it belongs to, and
sets the status. The root layout (`src/app/_layout.tsx`) shows a spinner while the status is
`loading`.

**Navigation follows the status by itself.** The root layout puts the app screens in a
`Stack.Protected guard={status === 'signedIn'}` and the auth screens in
`Stack.Protected guard={status === 'signedOut'}`. A screen that is not allowed cannot be
opened, and when the status changes (log in, log out) the router moves the user. No screen calls
`router.push` after a successful log in; it only has to change the session. The Expo docs
describe this: <https://docs.expo.dev/router/advanced/protected.md>.

### What is saved, and where

| What | Where | Why |
| --- | --- | --- |
| The **token** that proves the session | Secure storage (Android Keystore, iOS Keychain) | A secret |
| The **PIN**: a salt, a hash and the count of wrong guesses | Secure storage, one entry (`auth.pin`) | A secret, and the counter must not be editable |
| The **user's name and email** | App storage (`session`, AsyncStorage) | So the app can start **offline** |
| A **password** | **Nowhere.** Not saved, not logged | Never stored |

- **Offline start.** A travel app must open without a connection. If the service cannot be reached
  when the app starts, a user that was saved on the device stays logged in, and the token is
  checked again at the next start. If the service says the token is **no longer valid**, the user
  is logged out and the token is deleted.
- **Web.** There is no secure storage on the web, and a token in the browser's storage can be read
  by any script on the page, so on the web the token **only lives in memory**: a page reload logs
  the user out.
- **iOS Keychain.** On iOS the Keychain **survives an uninstall** when the app is installed again
  with the same bundle ID (Expo's documentation says so, and says not to rely on it). On Android
  secure storage is removed with the app. Decide with your security team whether a leftover token
  after a reinstall is acceptable.
- Saving never throws. A token that cannot be read counts as "no token", and one that cannot be
  saved lives until the app closes.

## The PIN lock

A 6-digit PIN **unlocks a session that already exists**. It does not replace the password: the
user logs in with email and password first, then turns on **Settings > Security > PIN lock**.

**Settings > Security** has three controls (`SecuritySection`, `useSecuritySettings`):

| Control | What it does |
| --- | --- |
| **PIN lock** (switch) | On means a PIN is set. Turning it on opens the Set PIN screen; turning it off opens the Remove PIN screen, which asks for the current PIN. The switch only shows the state, so it moves when the flow is finished and not when it is tapped |
| **Change PIN** (row) | Asks for the current PIN, then a new one twice. Disabled, with the reason, while the lock is off |
| **Biometric unlock** (switch) | See [Biometric unlock](#biometric-unlock) |
| **Lock after** (row) | Opens a bottom sheet: **Immediately**, **5 minutes**, **10 minutes** (the default), **15 minutes** or **Only when the app starts**. Disabled, with the reason, while the lock is off. See [When it locks](#when-it-locks) |

When a switch cannot do what it was asked to, it does not stay greyed out: a dialog
(`MessageDialog`) says why.

| Part | File |
| --- | --- |
| Hashing the PIN | `src/shared/auth/pinCrypto.ts` |
| How wrong guesses are slowed down | `src/shared/auth/pinLockout.ts` |
| Where the PIN is kept | `src/shared/auth/pinStorage.ts` |
| The state of the PIN and the lock | `src/shared/auth/pinStore.ts` (`usePinStore`) |
| The keypad | `src/modules/auth/components/PinPad.tsx` |
| When it locks again | `src/shared/auth/pinLockAfter.ts`, `src/shared/auth/useAutoLock.ts` |
| The lock on screen | `src/modules/auth/components/LockModal.tsx` |
| The screens | `src/modules/auth/screens/UnlockPin`, `.../SetPin`, `.../ProtectTrips` |

### When it locks

- **On a cold start**, always: when the app opens and a PIN is saved, `locked` is true until the
  right PIN is entered. The app waits for the PIN to be looked for before it shows any screen, so it
  never flashes before the lock.
- **When it comes back**, if it was away for longer than **Lock after** says (`useAutoLock`, called
  by the root layout). The clock starts when the app goes to the **background**, not when it is
  merely `inactive`: the system's own dialogs (the Face ID prompt) make the app inactive, and they
  must not lock the app they are helping to unlock. **Immediately** locks on every return;
  **Only when the app starts** never locks on return. The time away is kept in memory only: if the
  system ends the app while it is away, the next start is a cold start, which always asks.
- **The setting** is kept in the same secure storage entry as the PIN (`lockAfter`), because a
  setting that makes the lock weaker should not sit in a file that can be edited. A PIN saved
  before this existed, or a value that is not one of the options, gets the default of 10 minutes
  (the PIN itself stays valid). Changing the PIN keeps the setting; removing the PIN removes it.
- **Clock set back.** If the device's clock went back while the app was away, the time cannot be
  trusted, so the app locks (unless the choice is **Only when the app starts**).
- **The lock is a modal, not a route.** `LockModal` is a full-screen `Modal` over the app. The app
  underneath is left as it was (screen, scroll position, a form half filled in), so after unlocking
  the person is where they left off, and a native modal that was open cannot show through, because
  the lock is presented above it. Only the right PIN, a biometric pass or logging out closes it; the
  Android back button does nothing.

### The offer after sign up

Right after **sign up** (and only then, not after logging in) the **Protect your trips** screen is
shown, before the app: a shield, a title, **Set a PIN** (opens the Set PIN screen) and **Not now**.
`signUp` calls `offerPin()` before the status changes, so no other screen comes first. The root
layout has a group for `/protect` before the app's, so the router goes there first; when the offer
is over (`pinOffered` false) the app follows. The offer ends when the person taps **Not now** or when
a PIN exists. It is **not saved**: it is made once, and the PIN can still be turned on in Settings.
It is never made where a PIN cannot be kept (the web) or when there already is a PIN.
- **What is stored.** A random salt and the SHA-256 of salt and PIN, never the PIN. They are in
  secure storage, with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`. The counter of wrong guesses is in the
  same entry and **not** in AsyncStorage, because that is a plain file that could be edited to
  start guessing again.
- **Why a hash is not enough.** A 6-digit PIN has a million values, so anyone who gets the hash
  can try them all. The protection is the secure storage plus the limit on guesses in the app.
- **Wrong guesses.** The first four have no wait. The fifth waits 30 seconds, then 1 minute,
  5 minutes, 15 minutes and 1 hour. After the **tenth** wrong guess the user is **logged out**
  and has to use the password. A wait survives closing the app, and during a wait even the right
  PIN is refused. The wait uses the device clock, so setting the clock back shortens it.
- **Changing or removing** asks for the current PIN first, and counts wrong guesses in the same
  way, so a picked-up unlocked phone cannot swap or drop the PIN.
- **Forgot the PIN.** The link on the Unlock screen logs the user out (after a confirmation). The
  PIN is deleted with the session.
- **The PIN belongs to the session.** It is deleted on log out, when the saved session is no
  longer valid, and when a PIN is found without a session. If the PIN cannot be read at the
  moment it is checked, the user is logged out rather than let in.
- **A new install starts logged out.** iOS keeps the token and the PIN (Keychain) when the app is
  deleted, but erases the app's own storage, including the trips. On the first launch the app
  looks for a marker it leaves in its storage (`installMarker`). With no marker **and** no saved
  session, it is a new install, so the left-over token and PIN are deleted. An app that was only
  updated has a saved session, so it keeps its login and just gets the marker.
- **Web.** There is no secure storage, so the PIN is **not available**: tapping the PIN lock
  switch opens a dialog that says so.

### Biometric unlock

Face ID, Touch ID or a fingerprint can open the lock as well as the PIN. It is a switch in
**Settings > Security > Biometric unlock**, and it uses `expo-local-authentication`
(`src/shared/auth/biometrics.ts`).

- **It needs a PIN.** The PIN is what the person falls back to. The switch can always be tapped,
  and when turning it on is not possible a **dialog says why**: no PIN yet, no Face ID or
  fingerprint sensor on the device, or none set up in the device's settings. It can always be
  switched **off**, even if the face or finger was removed since.
- **The device is asked at the moment of the tap**, not when Settings opens, because Face ID can
  be set up while the app is running (`getBiometricStatus`).
- **Turning it on asks the person to pass the system dialog once**, so it is known to work. The
  setting is kept in the same secure storage entry as the PIN (`biometric`). A PIN saved before
  this existed has it off. Changing the PIN keeps it; removing the PIN removes it.
- **On the Unlock screen** the system dialog opens once by itself, and a button opens it again.
  The keypad is always there. Cancelling or failing is **not a wrong guess**.
- **A pass ends a wait** after wrong PINs and forgets the wrong guesses, because the system limits
  biometric tries by itself. If the last face or finger is removed from the device, the button
  and the dialog do not show and the PIN is the only way.
- **A failure is never silent.** Leaving the system dialog says nothing (it is the person's
  choice). Any other failure is shown, with the system's own code, in a dialog in Settings or as a
  message under the keypad on the Unlock screen: not recognized, locked out after too many tries,
  or unavailable. An iOS build **without the Face ID permission text** gets no system dialog at
  all and only the code `missing_usage_description`, so that code is shown too; see
  [Troubleshooting](troubleshooting.md#biometric-unlock-does-nothing-or-the-pin-lock-needs-the-pin-again).
- **The device passcode is not offered** in the dialog (`disableDeviceFallback`), because it would
  be a second way around the PIN.
- **Limit.** Anyone whose face or finger is enrolled on the phone can unlock the app, and a person
  who knows the device passcode can enrol another. The app does not bind the unlock to the
  biometric set that existed when it was turned on.
- **Native setup.** The `expo-local-authentication` plugin in `app.json` adds the Face ID usage
  text (`NSFaceIDUsageDescription`, English only for now) and the Android permissions. After
  changing it the app needs a new development build (`npx expo run:ios`); a reload is not
  enough. On the iOS simulator use **Features > Face ID > Enrolled**, then **Matching Face** or
  **Non-matching Face** to answer the dialog.
- **Web.** Not available (there is no PIN there either).

## Which service the app uses

`src/shared/auth/authService.ts` picks the service from `EXPO_PUBLIC_API_URL`. Put it in a
`.env.local` file in the project root (copy `env.example`), and restart Expo with
`npx expo start --clear`:

| `EXPO_PUBLIC_API_URL` | The app uses |
| --- | --- |
| not set | The **stand-in** inside the app. No server is needed, any password works |
| `auto` | The server in `server/` on the computer that runs Expo (port 3000). **Development only.** The computer's address is read from Expo, so it works on a phone too |
| `https://api.example.com` | That server. A plain `http://` address is accepted in development only |

The app refuses to start with a setting that is not valid (not an address, a user name or password
in it, a query, or `http://` or `auto` outside development), so a mistake in a build is found at
once and not by a user. The setting is visible in the built app, so it must be an address and never
a secret. In development the app prints which service it uses (`[auth] Using the back end at ...`).

### Using the real server

1. Start the server so that it can be reached from the network. In `server/`:
   `HOST=0.0.0.0 npm run dev` (see [Back end](backend.md#using-it-from-the-app)).
2. In the project root create `.env.local` with `EXPO_PUBLIC_API_URL=auto`.
3. Run `npx expo start --clear` and open the app. Log in, sign up and password reset now go to the
   server. Your accounts are in the server's development database (`server/.data/`).

### How the app talks to the server

`src/shared/auth/httpAuthService.ts` implements `AuthService` over HTTP ([API](api.md)):

- Every answer is **checked with Zod** before it is used. An answer in another shape, or with the
  wrong status, is an `unknown` error.
- The server's error codes become the app's `AuthError` codes: `invalidCredentials`, `emailTaken`,
  `invalidSession`, `invalidResetToken` and `rateLimited` have their own messages. A lost
  connection or no answer in 15 seconds is `network`. Everything else is `unknown`.
- A password or a token is only ever sent to the configured address, in the body or the
  `Authorization` header. Never in a URL, never to the console.
- The same `AuthService` is behind the screens either way, so they cannot tell the two apart.

A **contract test** in the server's tests (`server/contract/`) runs this service against the real
server code and checks that the form rules in the app and on the server give the same verdict for
many inputs. See [Testing](testing.md#the-contract-test).

### The password reset link

The email holds a link made from `PASSWORD_RESET_URL` on the server, with `?token=...`. In
development there is no email provider: the server prints the link in its log. The app's own scheme
(`travel-planner://reset-password?token=...`) only opens the app in a development or production
build; **in Expo Go** the link has to look like `exp://<your computer>:8081/--/reset-password?token=...`,
so set `PASSWORD_RESET_URL` on the server accordingly.

The reset screen is only available when logged out. A logged-in user who opens the link is taken
into the app (the route is protected).

## The stand-in for the back end

`createFakeAuthService` keeps **no accounts and no passwords**. It accepts any email and password,
names the user after the email (`anna.nowak@example.com` becomes "Anna Nowak"), and its "token"
simply carries the user, so a session survives a restart. It waits 700 ms before every answer so
the spinners can be seen.

**It is not secure.** A release must always set `EXPO_PUBLIC_API_URL` to a real server.

To try the error states of the screens, use these values:

| Where | Type | You get |
| --- | --- | --- |
| Log in | the password `wrong-password` | "Wrong email or password" |
| Create account | the email `taken@example.com` | "An account with this email already exists" |
| Any form | an email that starts with `offline@` | "Could not reach the server…" |
| Reset password | the token `invalid-token` | "This reset link has expired or was already used…" |
| App start | a token that is not valid | logged out, with the token deleted |

(The real server answers the first three in the same way for the same reasons, so they can also be
tried against it: a wrong password, an email that is taken, and a server that is not running.)

## Things that need a decision before real users sign up

- **Personal data.** Sign up collects a **name and an email address**, which are personal data
  (under GDPR, for example). Ask your **Data Privacy Officer** about what is collected, where it
  is stored, how long, and how it is erased. The email and name are also kept on the device for the
  offline start.
- **Terms and privacy policy.** The sign-up screen has a required checkbox with the text "I accept
  the Terms of Use and the Privacy Policy". **No such documents exist yet and nothing is linked**,
  so the wording is a placeholder. The text and the documents must come from **Legal**.
- **Delete account.** Built: **Settings > Account > Delete account** opens a
  dialog that asks for the password again, then calls `POST /v1/auth/delete-account`. Only when
  the server has deleted the account does the app erase this device: the token, the PIN, and all
  trips and stops (the sample trips do not come back). Theme and language stay, since they are
  not about the person. A wrong password, no connection or a limit leaves everything as it was
  and shows a message in the dialog. The stand-in service accepts any password but
  `wrong-password`. Trips are not synced by the app yet, but the server already deletes the
  trips and stops of a deleted account with it (a test checks this). What the server
  and its backups and logs keep, and for how long, is for your **Data Privacy Officer** to decide.
- **Sign in with Apple and Google.** Not built. If social sign-in is added on iOS, check Apple's
  current App Store rules for Sign in with Apple.

## Known limits

- The stand-in accepts any password. Only the real server checks them.
- With the stand-in, password reset sends nothing; with the real server in development the link is
  printed in the server's log, because no email provider is connected yet.
- There is no email verification, no "log out everywhere", and no change of password (only a reset).
- The PIN is checked on the device only. Someone with the unlocked phone's secure storage and
  enough time could still try PINs outside the app, which is why a longer password remains the real
  credential.
- Plain `http://` to a server works in Expo Go but is blocked by default in development builds on
  Android and iOS (and in every release build). Use https, or add an exception for development.
- The terms checkbox text is not linked to documents.
- Trips and stops are not tied to the account: after a log out and a log in as someone else, the
  same trips are on the device.
