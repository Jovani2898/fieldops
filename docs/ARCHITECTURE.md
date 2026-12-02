# FieldOps — Architecture

## Initial stack

- Expo SDK 58 and React Native 0.88.
- Expo Router for typed file-based navigation.
- TypeScript strict mode.
- Expo SQLite as the durable local store and outbox.
- A typed repository boundary separating screens from local and remote data sources.
- A dispatcher web app is planned as a separate React TypeScript application after the mobile flow is established.

## Mobile boundaries

```text
app routes
  -> feature screens and components
  -> auth context -> Supabase Auth (optional, configured by public environment values)
  -> job use cases
  -> typed job repository
  -> local SQLite store + sync outbox
  -> remote work-order API adapter (later milestone)
```

Screens must not issue raw SQL or make direct network calls. Domain transitions belong in job use cases; persistence and network behavior belong behind repositories.

Authentication is separate from work-order data. The app can authenticate users through Supabase Auth when configured; otherwise it offers a temporary demo session. Work orders remain fictional local seed data, and signing into an account does not imply that remote customer records or job sync are connected. The Expo publishable key and project URL are client configuration, not secrets; never include a Supabase secret/service-role key or database password in the app.

## Offline sync model

- **Implemented:** persist work-order snapshots locally in SQLite and store status transitions in an outbox with an operation ID, work-order ID, payload, creation time, and base version.
- **Implemented:** persist technician notes per work order in SQLite; notes are local-only until an authenticated remote sync contract is designed.
- **Implemented:** copy selected/captured evidence photos into app documents storage and persist their job association and timestamps in SQLite. Photo files and metadata stay on-device and are not included in the status sync outbox.
- **Implemented:** copy the selected profile photo into app documents storage and keep its URI in local profile state per signed-in/demo account. Profile-photo upload is not connected to a backend.
- **Implemented:** scan QR equipment IDs with Expo Camera and persist the decoded value, source, and scan time against a work order in SQLite. The scanner does not resolve arbitrary URLs or call a remote asset service.
- **Implemented:** edit the demo display name locally; for authenticated Supabase users, update the `full_name` user metadata field.
- **Implemented:** apply status changes locally and show `pending` while an operation is waiting in the outbox.
- **Implemented for the demo:** replay queued operations against a SQLite mock server, record idempotency keys, acknowledge successful operations, retain retryable failures, and detect base-version conflicts.
- **Implemented for the demo:** let a technician rebase and keep local work or discard it in favor of the mock server snapshot.
- **Implemented:** optional Supabase email/password sign-in and registration, persisted auth session, foreground token refresh, and sign-out.
- **Planned for production:** replace the mock server adapter with a remote API, bounded exponential backoff, account-scoped authorization policies, and reconnect triggers.
- If the server version changed after the local base version, surface a conflict and ask for an explicit resolution; do not use silent last-write-wins for job completion or evidence.

## Milestones

1. **Done:** product contract, typed domain model, navigation, seeded home and job detail screens.
2. **Done:** job lifecycle actions, local SQLite persistence, and durable outbox entries for status changes.
3. **Done in local simulation:** deterministic outbox replay, idempotency, conflict presentation, and two explicit resolution paths.
4. **Done locally:** profile photos, photo evidence, and QR equipment-ID scanning. The scanned ID is associated with a job; a remote equipment registry lookup remains future work.
5. Remote work-order API adapter, row-level access policies, and a dispatcher console when the mobile contract is stable.

## Environment configuration

Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_SUPABASE_URL` plus `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from a Supabase project to enable real account creation and sign-in. These values are embedded in the client bundle, so use only the publishable key. Keep secret keys and database credentials on a trusted server. Without configuration, the account forms explain that account actions are unavailable and allow entry to the local demo preview.

## SDK note

Expo SDK 58 was selected from the current stable release information. SDK 58 uses React Native 0.88 and requires a supported Node.js release; Node 25 is outside Expo's documented supported release lines, so `.nvmrc` pins the project to Node 24.
