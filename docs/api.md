# API

The contract between the app and the back end ([Back end](backend.md)). All paths start with
`/v1`. Bodies are JSON (`Content-Type: application/json`) and are limited to 10 kB. Fields that
are not listed are **refused** with a 400.

The calls match the app's `AuthService` interface (`src/shared/auth/types.ts`), and the app uses
them through `src/shared/auth/httpAuthService.ts`; see
[Authentication](auth.md#how-the-app-talks-to-the-server). A contract test keeps the two in step.

## Conventions

**Session.** Register and log in answer with a `token`. Send it on later requests as
`Authorization: Bearer <token>`. It is valid for `SESSION_TTL_DAYS` (30 by default) unless it is
ended earlier. Keep it in secure storage only.

**Errors** always have this shape, with a status that is 4xx for a problem with the request and
500 for a failure of the server:

```json
{
  "error": {
    "code": "validation",
    "message": "The request is not valid",
    "details": [{ "field": "email", "message": "must be an email address" }]
  }
}
```

`details` is only present for `validation`, with at most one entry per field. A message is for
developers; the app writes its own texts for a code.

| Code | Status | Meaning |
| --- | --- | --- |
| `validation` | 400 | The body is not valid (see `details`), or is broken JSON |
| `invalidCredentials` | 401 | Wrong email or password (the same for an unknown email) |
| `invalidSession` | 401 | The token is missing, unknown, expired or ended |
| `emailTaken` | 409 | An account with this email exists |
| `invalidResetToken` | 400 | The reset link is unknown, used, or expired |
| `limitReached` | 409 | The person already has the most trips (200), or the trip the most stops (500), allowed |
| `notFound` | 404 | No such route |
| `payloadTooLarge` | 413 | The body is over 10 kB |
| `routeNotFound` | 422 | The routing service found no route between the places |
| `routingUnavailable` | 503 | Routes are not set up (no key), or the routing service failed, was too slow, or answered something unexpected |
| `rateLimited` | 429 | Too many requests; the `Retry-After` header says how many seconds to wait |
| `internal` | 500 | A failure of the server; nothing more is said about it |

The first five codes (not `limitReached`) have the same names as the app's `AuthError` codes.

**Cache.** Every answer has `Cache-Control: no-store`.

## Rules for the values

| Field | Rule |
| --- | --- |
| `email` | Trimmed and lower-cased by the server. Looks like `a@b.cc`, up to 254 characters |
| `name` | Trimmed. 1 to 80 characters |
| `password` (new) | 8 to 128 characters, with at least one letter and one digit. **Not trimmed**: spaces count |
| `password` (log in) | 1 to 128 characters; the rules for a new password are not applied, so older passwords keep working |

## Endpoints

### `POST /v1/auth/register`

Creates an account and logs it in. Limit: 5 a minute per address.

```json
{ "name": "Anna Nowak", "email": "anna@example.com", "password": "Secret123" }
```

`201`:

```json
{
  "token": "Zk3...(43 characters)",
  "user": { "id": "2fa388f5-ec64-4cf9-a6eb-162acaeb7a8d", "name": "Anna Nowak", "email": "anna@example.com" }
}
```

Errors: `400 validation`, `409 emailTaken`, `429 rateLimited`.

### `POST /v1/auth/login`

Limit: 10 a minute per address.

```json
{ "email": "anna@example.com", "password": "Secret123" }
```

`200`: the same body as register. Errors: `400 validation`, `401 invalidCredentials`,
`429 rateLimited`.

### `GET /v1/auth/me`

Needs the `Authorization` header. This is how the app checks a saved token when it starts.

`200`:

```json
{ "user": { "id": "2fa388f5-ec64-4cf9-a6eb-162acaeb7a8d", "name": "Anna Nowak", "email": "anna@example.com" } }
```

Errors: `401 invalidSession`.

### `POST /v1/auth/logout`

Needs the `Authorization` header and no body. Ends **this** session only; the user stays logged in
elsewhere.

`204` with no body. Errors: `401 invalidSession` (also when the session was already ended).

### `POST /v1/auth/delete-account`

Needs the `Authorization` header. Deletes the account of the session's user **for good**, with
their sessions and reset links; nothing is kept. The password is asked for again, so a stolen
session alone cannot do it. Limit: 5 a minute per address.

```json
{ "password": "Secret123" }
```

`204` with no body. **Every session of the user ends**, and the email address can be registered
again. A wrong password is `401 invalidCredentials` (the same answer as a log in) and nothing is
deleted. Errors: `400 validation`, `401 invalidCredentials`, `401 invalidSession`,
`429 rateLimited`.

### `POST /v1/auth/password-reset`

Asks for a reset link. Limit: 5 a minute per address.

```json
{ "email": "anna@example.com" }
```

`202` with `{}`, **whether or not the address has an account**, and the same wording of the answer
either way. If there is an account, a link is sent to it (`PASSWORD_RESET_URL?token=<token>`).
Asking again cancels the earlier link. Errors: `400 validation`, `429 rateLimited`.

### `POST /v1/auth/password-reset/confirm`

Chooses a new password with the token from the link. Limit: 10 a minute per address.

```json
{ "token": "the token from the link", "password": "NewSecret456" }
```

`204` with no body. The token works **once**, expires after `RESET_TTL_MINUTES` (60), and **all
sessions of the user end**. A password that is not strong enough is a `400 validation` and does
**not** use up the link. Errors: `400 validation`, `400 invalidResetToken`, `429 rateLimited`.

The app has no screen for this step yet (it needs a link that opens the app).

## Trips and stops

Trips and their stops are kept for the person who made them, and **only that person can see or
change them**: the id of someone else's trip is answered like an id that does not exist
(`404 notFound`). All these calls need the `Authorization` header (`401 invalidSession` without
it), and the same `400 validation` rules as above apply.

The app works offline and syncs later, so the calls are made to be **repeated safely** and to
**merge**:

- **The app makes the ids.** An id is a uuid. Saving a trip or stop is `PUT` to its id: it creates
  it, or replaces it. Sending the same thing twice changes nothing.
- **The newest change wins.** Every change carries `updatedAt`, the time the person made it
  (ISO, in UTC, e.g. `2026-12-03T10:15:00.000Z`). It is applied when it is **not older** than the
  saved one. When it is older, nothing changes and the answer holds the saved version, which the
  app should take. A time in the future is taken as the time of the request.
- **Deleting leaves a mark.** A deleted trip or stop stays as a record with `"deleted": true`, so
  the other devices learn of the deletion. Deleting a trip deletes its stops. A later change
  (newer than the deletion) to a trip brings it back; its stops stay deleted.

### The trip and the stop

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "title": "Lisbon city break",
  "destination": "Lisbon, Portugal",
  "notes": "",
  "startDate": "2026-12-13",
  "endDate": "2026-12-15",
  "updatedAt": "2026-12-03T10:15:00.000Z",
  "deleted": false
}
```

```json
{
  "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  "tripId": "11111111-1111-4111-8111-111111111111",
  "date": "2026-12-13",
  "type": "meal",
  "title": "Dinner",
  "startTime": "19:30",
  "durationMin": 90,
  "notes": "",
  "url": "",
  "coordinates": { "latitude": 38.7071, "longitude": -9.1457 },
  "updatedAt": "2026-12-03T10:15:00.000Z",
  "deleted": false
}
```

| Field | Rule |
| --- | --- |
| `title` | Trimmed. 1 to 120 characters (trips and stops) |
| `destination` | Trimmed. Up to 200 characters |
| `notes` | Up to 2000 characters |
| `startDate`, `endDate`, `date` | `YYYY-MM-DD`, a date that exists. `endDate` is not before `startDate` |
| `type` | `lodging`, `meal`, `attraction` or `other` |
| `startTime` | `HH:mm`, 24 hours |
| `durationMin` | A whole number, 0 to 1440 |
| `url` | Empty, or an `https://` link, up to 2000 characters |
| `coordinates` | `null`, or both `latitude` (−90 to 90) and `longitude` (−180 to 180) |

### `PUT /v1/trips/:id`

The body is the trip **without** `id` and `deleted`. Limit: 120 writes a minute per address.

`200 { "trip": { ... } }` with the trip as it is afterwards. Errors: `400 validation`,
`404 notFound` (the id is someone else's), `409 limitReached`, `429 rateLimited`.

### `DELETE /v1/trips/:id`

Optional query `?updatedAt=<time>`: when the person deleted it (default: now). A deletion that is
older than the last change of the trip is ignored.

`200 { "trip": { ... } }` with the trip as it is afterwards (`deleted: true`, or `false` when the
deletion was ignored). Doing it again is fine. Errors: `400 validation`, `404 notFound`.

### `PUT /v1/stops/:id` and `DELETE /v1/stops/:id`

The same, with `{ "stop": { ... } }`. The body of `PUT` is the stop without `id` and `deleted`,
and has `tripId`: the trip must be the person's and **not deleted**, or the answer is
`404 notFound`. A trip holds at most 500 stops (`409 limitReached`).

### `GET /v1/sync`

What changed, for a device that wants to catch up. Limit: 30 a minute per address.

- Without a query: **everything that is alive**. This is the first sync of a device.
- With `?since=<time>`: everything stored **after** that time, **deleted records included**.

```json
{ "trips": [ ... ], "stops": [ ... ], "syncedAt": "2026-12-03T10:20:00.000Z" }
```

Keep `syncedAt` and use it as the next `since`, but **go back a few seconds** (for example 10):
a change that was still being saved when the answer was made could be missed otherwise, and
getting a change twice does no harm. The answer is not paged; the limits above keep it small.

### `POST /v1/routes`

Walking or driving distances and travel times for the stops of one day, from OpenRouteService.
Needs a session. Limit: 20 a minute per address. The server holds the provider key; the app never
sees it.

```json
{ "mode": "walking", "points": [{ "latitude": 38.7071, "longitude": -9.1457 }, { "latitude": 38.6979, "longitude": -9.2062 }] }
```

`mode` is `walking` or `driving`. `points` are the places in the order of the day: 2 to 25, each
with a latitude (-90 to 90) and a longitude (-180 to 180). Anything else is a `validation` error.

```json
{
  "route": {
    "legs": [{ "distanceMeters": 5230, "durationSeconds": 613 }],
    "totalMeters": 5230,
    "totalSeconds": 613,
    "path": [{ "latitude": 38.70711, "longitude": -9.14571 }]
  }
}
```

`legs` has one entry for each pair of neighbouring points. `path` is the line to draw, rounded
to 5 decimals. Failures are `routeNotFound` (422) and `routingUnavailable` (503); a caller should
fall back to straight lines on either. Nothing is stored, and the places are sent to the provider.

### `GET /health`

For load balancers. `200 {"status":"ok"}` when the database can be reached, `503
{"status":"unavailable"}` when not. Not limited.

## How the app uses it

`httpAuthService` implements the app's `AuthService` like this:

| `AuthService` | Call |
| --- | --- |
| `signIn(credentials)` | `POST /v1/auth/login` → `{ token, user }` |
| `signUp(input)` | `POST /v1/auth/register` → `{ token, user }` |
| `getUser(token)` | `GET /v1/auth/me` → `user` |
| `signOut(token)` | `POST /v1/auth/logout` |
| `deleteAccount(token, password)` | `POST /v1/auth/delete-account` |
| `requestPasswordReset(email)` | `POST /v1/auth/password-reset` |
| `confirmPasswordReset(token, password)` | `POST /v1/auth/password-reset/confirm` |

An answer with the status that was expected (200, 201, 202 or 204) is a success; anything else is
a failure. A failure becomes an `AuthError` with the `error.code` of the answer when the app knows
it (`invalidCredentials`, `emailTaken`, `invalidSession`, `invalidResetToken`, `rateLimited`), with
`rateLimited` also for any answer with the status 429. A connection that fails, or no answer in 15
seconds, is `network`. Anything else, such as `validation`, an error page of a proxy or an answer
in an unexpected shape, is `unknown`: the app checks a form before sending it, so a `validation`
error means the two sides disagree and is a bug.
