# Rule: Git Workflow (common)

**Always-follow.**

## Branching
- Never commit directly to `main`. Branch first: `feature/<short-desc>`, `fix/<short-desc>`.
- Keep branches focused on one logical change.

## Commits
- Small, atomic commits with imperative messages ("Add resume parser stub", not "added stuff").
- Subject line ≤ ~72 chars; body explains *why* when non-obvious.
- Do not commit secrets, build artifacts (`dist/`), or `node_modules/`.

## When to commit / push
- Commit or push only when the user asks.
- Never use `--no-verify` or bypass hooks unless explicitly requested. If a hook fails, fix the cause.

## PRs
- Open PRs against `main`. Describe what changed and how it was verified.
