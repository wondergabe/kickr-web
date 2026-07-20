## What & why

<!-- One or two sentences. Link the doc/contract if one exists (docs/…). -->

## TDD

- [ ] Started from a failing test (or explained below why this change is untestable)
- [ ] New logic lives where it's unit-testable (pure functions in `lib`/`content`)
- [ ] `npm run verify` passes locally

## Security

- [ ] No secrets in code, env examples, docs, or fixtures; browser env still anon-key-only
- [ ] Data-access changes go through RLS + narrow RPCs; auth gates fail closed (guard test added)
- [ ] Schema changes: dress-rehearsed on kickr-test, integration suite green, types regenerated — prod untouched until approved
- [ ] Tests target kickr-test only (never the prod project ref)

## Notes for reviewer

<!-- Anything non-obvious: trade-offs, follow-ups, what you did NOT do. -->
