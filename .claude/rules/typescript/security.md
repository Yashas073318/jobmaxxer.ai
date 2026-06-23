# Rule: TypeScript Security

> This file extends [../common/security.md](../common/security.md) with TypeScript-specific content. On conflict, this file takes precedence.

## Type safety as a security boundary
- Treat all external data as `unknown` and validate before use. A `strict` compiler is the first line of defense — do not silence it with `any` or unchecked `as`.
- Avoid non-null assertions (`!`) on values derived from the DOM or messages; handle the null case.

## Injection
- Never build DOM via `innerHTML` from resume/page content. Use `textContent` / typed DOM APIs.
- Never pass untrusted strings to `eval`, `Function`, `setTimeout(string)`, or template-driven HTML.

## Dependencies
- Keep runtime dependencies minimal (each is attack surface). Prefer the platform API over a library where reasonable.
