# Rule: TypeScript Coding Style

> This file extends [../common/coding-style.md](../common/coding-style.md) with TypeScript-specific content. On conflict, this file takes precedence.

## Types
- `strict` mode is mandatory (`tsconfig` has `strict: true`). No implicit `any`.
- Prefer `unknown` over `any` for untrusted input; narrow with type guards.
- Model domain data with explicit `interface`/`type` (e.g. `ResumeData`, `ContactInfo`). Make illegal states unrepresentable where practical.
- Use discriminated unions for message contracts and result types.

## Idioms
- `const` by default; `let` only when reassigned; never `var`.
- Prefer `readonly` for data that should not mutate.
- Use optional (`field?: T`) or `T | null` deliberately to represent "data may be absent" — central to the leave-blank-when-missing rule.
- Async over callbacks; always handle promise rejection.

## Modules
- ES modules (`import`/`export`). One concern per file.
- No default exports for shared utilities (named exports aid discoverability and refactors).
