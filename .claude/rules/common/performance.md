# Rule: Performance & Token Economics (common)

**Always-follow.** Performance here means both runtime efficiency and **token cost** — they share the same root cause: doing less, more precisely.

## Token economics
- **Cheapest sufficient model** — follow [agents.md](agents.md). Don't run opus on a haiku task.
- **Scoped tools** — narrow toolsets mean smaller agent prompts and fewer wrong turns.
- **Summaries over dumps** — subagents return findings, not raw file contents.
- **Modular files** — hundreds of lines, not thousands, so reads cost less context.
- **Prefer CLIs/skills over MCP wrappers** when both exist; MCP definitions inflate context.
- **Precise search** — targeted Grep/Glob over broad scans; stop exploring once answered.

## Runtime
- Avoid premature optimization; measure first.
- In the extension: don't block the page; keep content-script DOM work minimal and batched.

> Delegation specifics live in [agents.md](agents.md).
