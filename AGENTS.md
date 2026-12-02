# FieldOps Engineering Guide

## Product direction

FieldOps helps small service teams assign, complete, and review field jobs. The mobile app is the primary experience for technicians. A dispatcher web console is a later milestone.

## Working method

- Treat `docs/PRODUCT_SPEC.md` and `docs/ARCHITECTURE.md` as the source of truth.
- Before a meaningful feature, define its user flow, acceptance criteria, data changes, and failure states.
- Build one end-to-end slice at a time. Keep interfaces typed and responsibilities small.
- Prefer official React Native and Expo documentation for framework decisions; record version-sensitive decisions in the architecture document.
- Keep demo behavior honest. Clearly distinguish simulated connectivity, notifications, camera access, and backend behavior from working integrations.
- Do not add secrets, real customer data, or unsupported claims about releases, users, or outcomes.
- Keep the product interface focused on service work. Project background and engineering notes belong in the repository documentation.

## Code conventions

- TypeScript strict mode.
- Use named domain types for jobs, job status, and sync state.
- Keep sample data separate from screen components.
- Prefer accessible controls with visible labels and usable touch targets.
- Handle loading, empty, error, and offline states explicitly as each flow is implemented.
