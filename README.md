# FieldOps

FieldOps is a mobile work-order app for service technicians. It helps a team keep assignments, job progress, and work evidence together, including when connectivity is unreliable.

## Current scope

- Technician home screen with a daily schedule and clearly labeled demo connectivity state.
- Job list and job detail flow with valid status transitions.
- SQLite persistence for work orders and a durable outbox for locally queued status changes.
- Local mock-server replay with idempotency records, version-conflict detection, and explicit local/server resolution choices.
- Supabase email/password authentication when project configuration is present, plus an explicitly temporary local demo session.
- Tab navigation with labeled Today, Jobs, and Profile icons.
- Profile editing with display-name persistence, per-job technician notes, and photo evidence stored locally on device.
- Choose a profile photo from the library; the selected image is saved on the device and does not imply remote avatar upload.
- Capture a photo or choose from the library, attach it to a work order, and see it again when reopening the job. Photos are not uploaded or synced.
- Scan a QR equipment label from a work order and persist the decoded identifier locally; arbitrary QR URLs are not opened and no remote lookup is implied.
- Fictional job records remain local and separate from authenticated accounts; no real customer data is used.
- Planned: a real remote work-order sync adapter, retry backoff, a remote equipment registry, and a dispatcher console.

## Development

The mobile app uses Expo, React Native, TypeScript, Expo Router, and Expo SQLite. Use a supported Node.js release from `.nvmrc` before installing dependencies. The sync walkthrough is entirely local: the mock server is a separate SQLite table, not a remote service.

To enable real account creation and sign-in, copy `.env.example` to `.env.local`, fill in the Supabase project URL and publishable key, and restart Expo. Until configured, use **Continue with demo**; this only opens the fictional local sample workspace.

To show the conflict flow, start or complete a job, return to Today, choose **Simulate server edit**, then **Replay demo queue**. Open the conflicted job and choose whether to keep the local update or accept the mock server version.

```sh
npm install
npm run start
```

See [the product specification](docs/PRODUCT_SPEC.md), [architecture notes](docs/ARCHITECTURE.md), and [AI workflow](docs/AI_WORKFLOW.md).
