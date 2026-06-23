# Rule: TypeScript Patterns

> This file extends [../common/patterns.md](../common/patterns.md) with TypeScript-specific content. On conflict, this file takes precedence.

## Result & absence modeling
- Represent "field not found" explicitly with `T | null` / optional, not empty strings or sentinels. The autofill layer must distinguish *absent* from *empty*.
- Prefer a typed result shape `{ ok: true; value: T } | { ok: false; reason: string }` for operations that can fail, over throwing for expected outcomes.

## Type guards & validation
- Validate untrusted data (DOM reads, messages, parsed resume content) at the boundary with type guard functions (`function isX(v: unknown): v is X`).
- Never trust a cast (`as X`) on external data — narrow it instead.

## Shared contracts
- Define cross-context message types once in `src/shared/messages.ts` and import them in both background and content scripts. Use a discriminated union keyed on a `type` field.

## Async
- Wrap `chrome.*` callback APIs in typed promise helpers where the promise form isn't available.
