# FieldOps — Product Specification

## Problem

Small service teams often coordinate assignments and job updates across calls, chats, and paper notes. A technician may need the address, job instructions, equipment details, and proof of work in one place. Weak connectivity can interrupt updates.

## Users

- **Technician:** receives assigned jobs, plans the day, records progress, and submits completion evidence from a phone.
- **Dispatcher:** creates and assigns jobs, monitors progress, and reviews completed work. The dispatcher web console is a later milestone.

## Product promise

Give technicians a clear, reliable job workflow and give dispatchers a consistent view of job status and submitted evidence.

## MVP flow

1. Technician signs in or chooses the clearly labeled local demo preview.
2. Technician opens the daily schedule and sees assigned jobs and current sync state.
3. Technician opens a job and reviews the fictional customer, address, visit window, instructions, and equipment.
4. Technician starts the job, records notes, and adds completion evidence.
5. Technician completes the job; if offline, the change remains queued locally.
6. In the demo, queued changes replay against the local mock server and show acknowledgements or conflicts.

## Authentication flow

- Sign-in and registration use Supabase Auth when the public project URL and publishable key are configured.
- Email confirmation is handled according to the Supabase project’s Auth settings.
- Without configuration, account actions are visibly unavailable and a visitor may enter a temporary demo session.
- Demo access is not an account, does not persist as an authenticated session, and uses only fictional seeded work orders.
- Signing out clears the demo session or ends the Supabase session.

## MVP acceptance criteria

- A visitor can create or sign into an account when Supabase is configured, or choose the clearly labeled local demo preview.
- A signed-in or demo user can open the home screen, find a fictional job, and view its full detail.
- A job can move through `scheduled`, `in_progress`, `blocked`, and `completed` states with valid transitions.
- Job state and queued status operations survive an app restart in SQLite.
- Offline work is visibly marked as pending sync; the interface never reports a successful server sync before confirmation.
- Replayed operations are idempotent, and sync conflicts are surfaced instead of silently overwriting newer server data.
- A technician can explicitly keep a local change or accept the server snapshot after a version conflict.
- The demo replay and concurrent-edit controls clearly state that they use a local mock server.
- Account screens never imply that sample jobs are live customer data or connected to the authenticated account.
- Core controls have labels and touch targets suitable for one-handed field use.
- Successful profile, job, note, photo, equipment-tag, and demo sync actions show a dismissible confirmation toast.
- A user can open profile information from the avatar or Profile tab and edit their display name.
- A user can select a square profile photo from the library and see it on the Profile tab; the photo stays on-device until profile storage is configured.
- A technician can start QR scanning directly from the active job card on Today or from the Equipment section of job details; the scanned asset ID is linked to that job.
- A technician can save a note to a job on-device, close the screen, and find the note again when reopening that job.
- A technician can take a photo or choose one from the library, attach it to a specific job, and find it again after reopening the job.
- A technician can scan an equipment QR code from a job, see the decoded ID linked to that job, and find it again after reopening the job.
- The QR scanner accepts QR values only, handles denied/unavailable camera access, and does not open scanned URLs or contact a remote asset service.
- Photo permission is requested only when the technician chooses the matching action; saved photos remain in app storage and are labeled as not uploaded.
- If camera permission is denied or photo/file persistence fails, the technician sees a clear message and the job remains usable.

## Out of scope for the current mobile slice

- Real customer records and remote work-order sync acknowledgement.
- Payments, payroll, route optimization, live location tracking, and marketplace features.
- Real push delivery before server and device credentials are configured.
- Dispatcher web console implementation before the mobile job lifecycle is stable.

## Demo requirements

- Seeded fictional technicians, customers, locations, and work orders only.
- Job notes and evidence photos are currently device-local and must not be shown as remotely synced.
- A clearly labeled demo connectivity control for demonstrating offline and sync states.
- No claims that simulated integrations are connected to real devices or services.
