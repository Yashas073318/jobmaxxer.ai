# Rule: Testing (common)

**Always-follow.** Verification discipline for all changes.

## Test before "done"
- Run the relevant typecheck/build/tests before declaring a task complete.
- **Never claim success on failing output.** Report failures honestly with the actual error.

## Coverage expectations
- New logic ships with tests for the happy path and the important edge cases.
- For this project, the critical edge case is **missing data**: when a resume field is absent, the field must be left blank — assert that it is never fabricated.

## Reliability framing (pass@k vs pass^k)
- **pass@k** — at least one of k attempts succeeds. Use this mindset when you "just need it to work" (e.g. exploratory spikes).
- **pass^k** — all k attempts must succeed. Use this for code that must be **consistent** (autofill correctness, security paths). Aim for determinism and add tests that lock it in.

> Language-specific test tooling: `../typescript/testing.md` (extends this file).
