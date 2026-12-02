# FieldOps — Current Status

## Completed in the first mobile slice

- Expo Router navigation with Today, Jobs, Profile, and job detail screens.
- Fictional seeded work orders for the Batumi demo workspace.
- SQLite schema for work orders and a durable operation outbox.
- Validated local transitions from scheduled to in progress to completed.
- Local status changes persist and appear in the outbox; the UI says there is no live server sync.
- Deterministic outbox replay against a SQLite mock server, with idempotency records and base-version conflict detection.
- Conflict resolution choices to rebase and keep the local change or accept the mock server snapshot.
- A walkthrough control to create a concurrent mock-server edit and reproduce a conflict.
- Native Supabase email/password sign-in and registration flow, with persisted sessions and sign-out; requires project URL and publishable key.
- Explicit demo entry for portfolio preview, plus Today, Jobs, and Profile tab icons.
- Profile information view reachable from the home avatar and Profile tab, with editable display name and read-only email.
- Profile photos can be selected from the library, copied to app documents storage, and displayed in the Profile tab; the photo URI is kept locally per signed-in/demo profile.
- Technician notes saved per work order in SQLite and visibly marked as device-local.
- Work-order evidence photos can be captured or chosen from the library, copied into app documents storage, and reloaded from SQLite; the UI clearly says they remain local and are not uploaded.
- Equipment QR scanning is available from the active job on Today and from job details. The decoded ID and scan source are saved locally and reloaded with the job; scanned URLs are never opened and there is no remote asset lookup.
- iOS simulator build launched on iPhone 17 Pro; demo entry and auth screens are visible.
- Strict TypeScript check and standalone iOS JavaScript bundle export complete.
- Strict TypeScript configuration, app brief, architecture notes, and AI workflow guidance.

## Next implementation milestones

1. Connect the app to a Supabase project and enable account creation/sign-in.
2. Design access-controlled work-order tables and replace local mock-server replay with real remote sync, keeping portfolio records fictional.
3. Add bounded retry/backoff and clear failed-operation recovery behavior; include notes in the remote operation contract.
4. Connect the local evidence and equipment-tag records to an authenticated remote API contract, then build the dispatcher web console against that API.

## Environment note

Expo SDK 58 requires a supported Node release. This project pins Node 24 in `.nvmrc`; use that release for repeatable local development and native builds.
