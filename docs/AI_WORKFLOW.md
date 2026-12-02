# AI-Assisted Engineering Workflow

1. **Specify:** define the user flow, measurable acceptance criteria, data changes, and failure states before prompting for implementation.
2. **Slice:** build one end-to-end scenario at a time; keep each change reviewable and recoverable.
3. **Implement:** ask AI to use the existing domain types and repository boundary; do not let screens own business rules or SQL.
4. **Review:** inspect generated changes against the specification, current official framework docs, privacy, accessibility, and dependency compatibility. Reject invented APIs and unsupported product claims.
5. **Verify:** run only checks appropriate to the environment, inspect their output, and record unverified behavior as such.
6. **Checkpoint:** update the status and architecture notes when implementation changes the project contract.

AI-generated code is treated as a proposal. Keep prompts scoped, pass only fictional demo data, and make the expected file and behavior boundaries explicit. Framework claims are checked against current official documentation; integrations are labeled as simulated until credentials and a real service are configured.
