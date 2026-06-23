# CLAUDE.md — jobhunter

Project config for Claude Code. Built the **ECC** way ([affaan-m/ECC](https://github.com/affaan-m/ECC)): rules + scoped subagents + token-optimized delegation.

## What this is
A **TypeScript Manifest V3 Chrome extension** that extracts structured data (contact, education, experience) from a user's resume and **autofills SWE/SDE job-application forms** on common ATS platforms (Greenhouse, Lever, Workday, …).

**Core product rule — leave blank, never fabricate.** If a value can't be found in the resume, the field is left untouched so the user fills it manually. Distinguish *absent data* from *failure*; skipping is normal.

## Tech stack
- **Language:** TypeScript (strict).
- **Platform:** Chrome Extension, Manifest V3 (background service worker + content script + popup).
- **Build:** esbuild (bundles each entry to `dist/`); `tsc --noEmit` for typecheck.

## Commands
| Command | What it does |
|---------|--------------|
| `npm install` | Install dev dependencies |
| `npm run typecheck` | `tsc --noEmit` — must pass before "done" |
| `npm run build` | esbuild → `dist/` (background, content, popup) |
| `npm run watch` | Rebuild on change |

Load `dist/` unpacked at `chrome://extensions` (Developer mode) to run.

## Layout
```
src/
  background/   service worker (message router)
  content/      DOM detection + autofill in the page
  parser/       resume → ResumeData (extraction)
  autofill/     ATS selectors + field mapping + DOM application
  shared/       cross-context types & message contracts
  popup/        trigger UI
```

## Rules (load every session — always follow)
Layered cascade in `.claude/rules/` — **specific overrides general**:
- `common/` — baseline (style, security, testing, patterns, performance, git).
- `typescript/` — extends common for TS.
- `chrome-extension/` — MV3 domain (permissions, CSP, messaging, resilient selectors).

Read **`.claude/rules/common/agents.md` first** — it is the delegation/token policy.

## Delegation policy (token optimization)
Delegate the **cheapest sufficient model**; give each agent **scoped tools**; subagents **return summaries, not dumps**.

| Task | Agent | Model |
|------|-------|-------|
| Exploration / search | `explorer` | haiku |
| Simple single-file edit | `simple-editor` | haiku |
| Writing docs | `doc-writer` | haiku |
| Multi-file implementation | `implementer` | **sonnet (default ~90%)** |
| PR / code review | `code-reviewer` | sonnet |
| Complex architecture | `architect` | opus |
| Security analysis | `security-reviewer` | opus |
| Debugging complex bugs | `debugger` | opus |

**Escalate to opus** only when: the sonnet attempt failed, the task spans 5+ files, it needs architectural decisions, or it's security-critical. Start every new task with `explorer` (haiku) before spending on expensive agents. Launch independent agents in parallel (one message, multiple calls).

Agent definitions: `.claude/agents/`.

## Team & direction
Four named instances collaborate here — see [`TEAM.md`](TEAM.md) for roles, authority, staggered
deployment, context rotation, and the Decision Log:
- **alpha** — lead / Deep Research Agent (renamed from "bravo" 2026-06-24). **Authority over bravo, charlie,
  delta; owns charlie's direction** (`instruction.md`).
- **bravo** — Scaffolding Agent (renamed from "alpha" 2026-06-24). Owns the scaffold; **does not task
  charlie** — feeds scaffold facts to alpha; scaffolds a new phase only after alpha's blueprint is locked
  and triggers it (staggered deployment, `TEAM.md` §3a).
- **charlie** — Implementation Agent. Builds feature logic; **takes direction from alpha only**; marks
  ledger items `Task Complete` to trigger delta.
- **delta** — Validator Agent. Wakes on charlie's `Task Complete` ledger entries; runs build/tests/
  architecture-conformance; routes failures back to charlie (`TEAM.md` §3c).

Active sprint lives in `instruction.md`; completed/verified work is archived to
[`archive_instructions.md`](archive_instructions.md) by alpha, keeping charlie's ledger lean.

## Status
Scaffold phase complete: harness + extension skeleton. Feature logic (parsing, ATS selectors, field mapping) is the **active phase** — see `goal.md` and `instruction.md`.
