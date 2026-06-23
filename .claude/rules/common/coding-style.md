# Rule: Coding Style (common)

**Always-follow.** Language-agnostic style baseline. Language folders may override.

## Modularity (also a token win)
- Keep files in the **hundreds of lines, not thousands**. Split by responsibility.
- One module = one clear concern. Prefer small, composable functions.
- A modular codebase is cheaper to read into context and easier to review.

## Naming & clarity
- Descriptive, intention-revealing names. No cryptic abbreviations.
- Match the naming and structure of surrounding code — write code that reads like the file it lives in.

## Hygiene
- **No stray `console.log`** (or language equivalent) committed to source.
- **No emojis in code** or identifiers.
- No commented-out dead code; delete it (git remembers).
- No secrets, API keys, or credentials in source — use env/config.

## Reuse first
- Before writing new code, search for existing utilities/patterns and reuse them. Avoid duplication.

> Language-specific style: see `../typescript/coding-style.md` (extends this file).
