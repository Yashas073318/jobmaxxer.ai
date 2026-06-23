# Rule: Patterns (common)

**Always-follow.** General design patterns and conventions, language-agnostic.

## Structure
- Separation of concerns: parsing, mapping, and DOM application are distinct layers that communicate through typed contracts.
- Depend on interfaces/types, not concrete details, across context boundaries.
- Pure functions for data transforms (resume → structured data → field map); side effects (DOM writes) isolated at the edges.

## Error handling
- Make failure explicit. Return typed results or throw — never swallow errors silently.
- For autofill: an unmapped or missing field is a **normal outcome (skip it)**, not an error. Distinguish "no data" from "failure".

## Contracts
- Cross-context messages (background ↔ content) use a single shared, typed message schema. No ad-hoc string payloads.

> Language-specific patterns: `../typescript/patterns.md` (extends this file).
