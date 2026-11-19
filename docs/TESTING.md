# Testing Strategy

## Test layers
- Unit: pure utilities, validators, and business services.
- Component: React components and user interactions.
- Integration: Express routes, middleware, and persistence behavior.
- End-to-end: critical user journeys across frontend and backend.

## Expectations
- Add tests for new business behavior and regression fixes.
- Cover success, validation failure, unauthorized, forbidden, not-found, conflict, and unexpected error paths as relevant.
- Use a dedicated test database or isolated test schema.
- Never run destructive tests against production.
- Keep tests deterministic; avoid dependence on real third-party services.
- Mock external services at boundaries, not internal business logic indiscriminately.

## Before completion
Run applicable scripts from package.json, for example:
- lint
- typecheck
- test
- build

Only report commands that were actually run and their actual result.
