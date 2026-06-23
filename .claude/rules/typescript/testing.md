# Rule: TypeScript Testing

> This file extends [../common/testing.md](../common/testing.md) with TypeScript-specific content. On conflict, this file takes precedence.

## Tooling
- `npm run typecheck` (`tsc --noEmit`) is the minimum gate — it must pass before any task is "done".
- Unit tests for pure logic (parser, field mapper) with a fast runner (e.g. Vitest/Jest). Mock `chrome.*` and the DOM (jsdom) for unit scope.

## What to test
- **Parser:** structured extraction from representative resume inputs; absent sections return `null`/empty, never fabricated values.
- **Field mapper:** known ATS fields map correctly; **unknown/missing fields are skipped** (the core invariant) — assert nothing is written for them.
- **Messages:** type guards reject malformed payloads.

## Determinism
- Autofill and security paths follow **pass^k** (every run must succeed). Avoid time/order-dependent tests; seed any randomness.
