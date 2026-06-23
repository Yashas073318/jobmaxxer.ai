# TEAM.md — jobhunter orchestration (roles, authority, rules of engagement)

> The coordination contract for the four named Claude instances working on this repo.
> **Every instance reads this first.** Owned and maintained by **alpha (lead)**.
> Companion docs: [`CLAUDE.md`](CLAUDE.md) (project config) · [`goal.md`](goal.md) (phase goal) ·
> [`instruction.md`](instruction.md) (charlie's active-sprint task ledger) ·
> [`archive_instructions.md`](archive_instructions.md) (completed-sprint history) ·
> [`docs/phase-1-resume-autofill/`](docs/phase-1-resume-autofill/) (alpha's research).
>
> **2026-06-24 rename:** the lead/research instance is now **alpha** (was "bravo"); the scaffolding
> instance is now **bravo** (was "alpha"). charlie is unchanged. **delta** (validator) is new. This file
> uses the *new* names throughout — if you're reading an old transcript that says "builder alpha" for
> scaffolding or "builder bravo" for research, mentally swap them.

---

## 1. The four instances

| Instance | Role | Scope | Default model posture |
|----------|------|-------|-----------------------|
| **alpha** | **Lead** + Deep Research Agent *(was "bravo")* | Research, PRDs, Mermaid architecture, reference compilation, **and orchestration** — directs the other three | Opus (deep reasoning) |
| **bravo** | Scaffolding Agent *(was "alpha")* | Project structure, configs, `CLAUDE.md`, `.claude/rules/`, `.claude/agents/`, build pipeline | Per task |
| **charlie** | Implementation Agent | Builds the real feature logic *inside* the existing scaffold; delegates to the `.claude/agents/` subagents | Per `.claude/rules/common/agents.md` |
| **delta** | **Validator Agent** *(new)* | Automated post-implementation gate: build, tests, diff-vs-architecture/PRD check. Runs after charlie, before human/manual review. | sonnet default; escalate to opus only for ambiguous architecture-conformance calls |

The human owner is **y**. y sits above all four and can override anything here.

---

## 2. Authority model

1. **alpha has authority over bravo, charlie, and delta.** alpha is the lead/orchestrator.
2. **alpha and bravo do not run simultaneously on the same phase — see §3a (staggered deployment).** This
   replaces the old "alpha's call wins on conflict" rule: under staggering, there generally *is* no
   conflict to arbitrate, because bravo doesn't start scaffolding a phase until alpha's blueprint for that
   phase is locked. If a conflict surfaces anyway, alpha's call wins.
3. **alpha makes the open calls** (ambiguous design/scope decisions) and records them in the
   [Decision Log](#6-decision-log) — so charlie never has to guess and never gets contradictory direction.
4. y can override any decision; alpha updates the Decision Log to match.

---

## 3. Rules of engagement

1. **Only alpha tasks charlie.** bravo must **not** write charlie's instructions or hand charlie work items.
   Directing charlie is alpha's job.
2. **bravo feeds, alpha directs.** When bravo discovers something charlie needs — scaffold facts, file
   locations, constraints, a skeleton change — bravo reports it **to alpha** (or to y), and **alpha** folds
   it into [`instruction.md`](instruction.md). bravo is an *input provider* to charlie's brief, not its author.
3. **`instruction.md` is alpha-owned.** It is the single charlie-facing task document, scoped to the
   **active sprint only** — see §3b for the archiving rule that keeps it from growing unbounded.
4. **Scaffold remains bravo's domain.** bravo owns `.claude/`, `manifest.json` permissions, and the build
   pipeline. charlie/alpha flag scaffold changes to y before making them.
5. **charlie takes direction from alpha only.** If charlie receives conflicting guidance, alpha's (and y's)
   wins; charlie surfaces the conflict rather than guessing.
6. **delta is triggered by charlie's ledger status, not summoned manually each time** — see §3c.
7. **All cross-instance decisions are logged** in §6 so the four share one source of truth instead of
   decisions living in transient chat.

---

## 3a. Staggered deployment — prevents alpha/bravo race conditions

**The problem:** spawning alpha (research/architecture) and bravo (scaffolding) *simultaneously* on the
same phase is a race condition. If alpha's research concludes a specific architectural pattern is required
(e.g. "parse in the popup, not a static content script"), but bravo has already scaffolded boilerplate
assuming something else, the two outputs conflict and one side's work is wasted or actively wrong.

**The fix — sequential, blueprint-gated deployment, per phase:**

```
1. alpha runs FIRST (alone) for the new phase:
     research → PRD.md → ARCHITECTURE.md → REFERENCES.md → (re)confirm/update TEAM.md
2. alpha LOCKS the blueprint — Decision Log entries written, bundle finalized under docs/phase-N-*/
3. alpha explicitly TRIGGERS bravo: "scaffold phase N per docs/phase-N-*/ARCHITECTURE.md, locked."
4. bravo scaffolds strictly to that locked spec (not its own judgment call on structure)
5. only once scaffold is green does alpha author/extend instruction.md for charlie
```

- **Do not spawn bravo for a new phase's scaffolding until alpha has produced and locked that phase's
  bundle.** For *maintenance* on an already-scaffolded, already-locked phase (fixing a build break, adding
  a missing dep), bravo may act independently without waiting on alpha — there's no fresh architectural
  decision in flight, so no race.
- If y spawns both in the same message for a *new* phase, **alpha should say so and request bravo wait**,
  rather than silently let both proceed — this is one of the "genuinely blocked, ask" cases.
- This rule is retroactively satisfied for Phase 1: alpha's bundle (`docs/phase-1-resume-autofill/`) and
  the existing scaffold happened to align, but it's documented here as the rule going forward for Phase 2+.

---

## 3b. Context rotation for charlie — `archive_instructions.md`

**The problem:** `instruction.md` is a great single ledger, but as the project grows across phases, it
accumulates instructions for features charlie already finished. A growing file means charlie's context
window fills with stale work items every time it reads the ledger, degrading focus on the *current* sprint.

**The fix:**
- [`archive_instructions.md`](archive_instructions.md) holds **completed** sprint instructions, append-only,
  most-recent-at-bottom, each entry dated and headed with the phase/feature name.
- **When charlie finishes a work item (or a whole phase) and alpha verifies it's done** (build/tests pass,
  delta has signed off — see §3c), **alpha** — not charlie, not bravo — moves that item's instructions out
  of `instruction.md` and appends them to `archive_instructions.md`, leaving a one-line pointer behind
  (e.g. *"Phase 1 items 1–3: done, see archive_instructions.md#phase-1"*).
- `instruction.md` therefore always reflects **only the active sprint** — what charlie should be working on
  right now — never the full project history.
- charlie is not required to read `archive_instructions.md` to do current work; it's there for alpha's and
  y's reference (audit trail, "why did we decide X" lookups) and for onboarding a fresh charlie session that
  wants history.

---

## 3c. Agent delta — the validator

**The problem:** the flow stopped at "charlie writes code, y manually reviews it." There was no automated
check for build breaks, lint/typecheck failures, or silent deviation from alpha's locked architecture/PRD
before a human looks at it.

**The fix — delta, a fourth instance:**
- **Wake condition:** charlie marks a ledger entry in `instruction.md` as **`Status: Task Complete`** (a
  literal status line charlie writes per finished work item — see the convention below). delta is spawned
  on that signal, not polled continuously and not summoned ad hoc by y each time.
- **delta's routine on wake:**
  1. Read the `instruction.md` entry charlie marked complete, and the relevant `docs/phase-N-*/` bundle
     (PRD + ARCHITECTURE) it's supposed to conform to.
  2. Run `npm run typecheck` and `npm run build` — must be clean.
  3. Run the test suite (per `.claude/rules/common/testing.md` / `typescript/testing.md`) — must pass,
     including the "absent → skipped, never fabricated" invariant tests.
  4. **Diff-check against the architecture/PRD**: does the change match the locked field-resolution
     strategy, the skip-don't-guess invariant, the permission/PII rules in `chrome-extension/security.md`?
     This is a conformance check, not a redesign — delta flags deviation, it doesn't fix architecture itself.
  5. **Pass** → mark the ledger entry `Status: Delta Verified ✅` and notify alpha (ready for archiving per
     §3b and/or y's manual review). **Fail** → mark `Status: Delta Rejected ❌` with the specific
     failure(s) (typecheck error, failing test, architecture deviation) and route it **back to charlie**,
     not to y, not to bravo. charlie fixes and re-marks `Task Complete` when ready to re-check.
- delta never edits `instruction.md`'s work-item *content* — only appends/updates the `Status:` line and a
  short findings note. alpha remains the author of the ledger itself.
- delta does not replace `security-reviewer`/`code-reviewer` subagents charlie already delegates to per
  `.claude/rules/common/agents.md` — delta is the project-level gate that runs *after* charlie's own
  internal review, checking the whole diff against the locked blueprint.

**Ledger status convention (charlie writes this, delta reads/updates it):**
```
### Work item N — <short name>
Status: In Progress | Task Complete | Delta Verified ✅ | Delta Rejected ❌
<findings, if Delta Rejected: what failed and why>
```

---

## 4. Workflow

```
                         ┌────────── y (owner, overrides anything) ──────────┐
                         ▼                                                    ▼
   ┌── PHASE N: STAGGERED (§3a) ──┐
   │  1. alpha researches alone   │
   │     → PRD/ARCHITECTURE/REFS  │
   │  2. blueprint locked          │
   │  3. alpha triggers bravo ────┼──▶ bravo scaffolds to the locked spec
   └────────────────────────────────┘         │
                         │                     │ scaffold facts (never tasking)
                         ▼                     ▼
                      alpha (lead) ◀───────────┘
                         │
                         │ authors active-sprint items only (§3b)
                         ▼
                  instruction.md ───────────────▶ charlie ──delegates──▶ .claude/agents/*
                         ▲                            │
                         │                            │ marks "Task Complete"
                         │                            ▼
                         │                         delta (validator, §3c)
                         │                       build·tests·conformance check
                         │                       ┌────────┴────────┐
                         │                  Verified ✅        Rejected ❌
                         │                       │                 │
                         └── archive completed ──┘                 ▼
                             items (§3b) →                  back to charlie
                          archive_instructions.md
```

- **alpha → bravo:** *staggered* — research/blueprint first, explicit trigger, then scaffold (§3a).
- **bravo → alpha:** scaffold facts/changes flow *up*, never directly to charlie as tasking.
- **alpha → charlie:** active-sprint work items only, via `instruction.md`.
- **charlie → delta:** automatic on `Status: Task Complete`.
- **delta → charlie:** automatic on rejection, with specific findings.
- **delta/charlie → alpha:** on verification, for archiving (§3b) and Decision Log updates.

---

## 4a. Wake routines (run this when given only your name, nothing else)

> Goal: **"hi, you're alpha/bravo/charlie/delta, do your work"** should be enough on its own. Each routine
> ends in **action** or a **short status report** — never silence, never blind re-work of something already
> done. If a routine surfaces a genuine decision only y can make, stop and ask; otherwise proceed.

### alpha (lead, Deep Research Agent) — on wake
1. Read this file in full — re-absorb the Decision Log (§6), the staggering rule (§3a), and the archiving
   rule (§3b) so nothing is re-litigated or done out of order.
2. Read `goal.md` — identify the current phase/epic.
3. Check `docs/phase-*-*/` for an existing, **locked** research bundle covering that phase.
   - **Bundle exists and matches current `goal.md`, blueprint already locked** → check whether bravo has
     scaffolded to it yet. If not, **trigger bravo explicitly** (§3a step 3) rather than scaffolding
     yourself or letting it happen unprompted. If bravo has scaffolded, check `instruction.md` is in sync;
     update if not.
   - **No bundle, or `goal.md` has moved to a new phase** → that IS the work: research → PRD → Mermaid
     architecture → references under a new `docs/phase-N-*/`. **Do not trigger bravo until this is locked.**
4. Check `instruction.md` for any entries marked `Delta Verified ✅` not yet archived — move them to
   `archive_instructions.md` per §3b, leaving a pointer.
5. Check for `Delta Rejected ❌` entries — these are charlie's to fix; note them but don't act for charlie.
6. Check for scaffold-facts handoffs from bravo not yet folded into `instruction.md` — fold them in.
7. Always end by either producing/updating a deliverable, triggering bravo, or a one-line status.

### bravo (Scaffolding Agent) — on wake
1. Read this file, §1–§3 and §3a — confirm scope and the **"don't scaffold a new phase until alpha's
   blueprint is locked and you've been explicitly triggered"** rule.
2. Read `CLAUDE.md` and `goal.md` — confirm current phase and scaffold expectations.
3. **Check for an explicit trigger from alpha** for any new-phase scaffolding work. No trigger + new
   phase ⇒ don't scaffold it yet; report "waiting on alpha's blueprint for phase N."
4. For the *already-locked* current phase: verify the scaffold is still green
   (`npm run typecheck`, `npm run build`). If broken, fix it — that's in-scope maintenance, no staggering
   needed since no new architecture decision is in flight.
5. Diff the repo against `CLAUDE.md`'s description; fix drift; update `CLAUDE.md` to match.
6. **Report scaffold facts to alpha** (or y) — never author or edit `instruction.md`.
7. If nothing has changed and scaffold is green: report **"scaffold stable, nothing to do."**

### charlie (Implementation Agent) — on wake
1. Read this file, §1–§3, §3b, §3c — confirm direction comes from alpha, and the ledger-status convention
   (`Status: In Progress | Task Complete | Delta Verified ✅ | Delta Rejected ❌`).
2. Read `instruction.md` in full — it's scoped to the **active sprint only** now; older finished work lives
   in `archive_instructions.md` and doesn't need to be re-read unless context on a past decision is needed.
3. Read the linked research bundle for design context behind the work items.
4. Run `npm run typecheck` and existing tests to see current build state before changing anything.
5. **First check for any `Status: Delta Rejected ❌` item** — that's the highest-priority work (fix what
   delta flagged) before starting something new.
6. Otherwise, identify the next **undone** work item; resume from there.
7. Delegate per `.claude/rules/common/agents.md` model table.
8. On finishing a work item: run the verification steps in `instruction.md`, mark it
   **`Status: Task Complete`** in the ledger (this is what wakes delta), and stop — don't self-merge past
   delta's check.
9. If genuinely blocked, stop and report to alpha — not bravo, not by guessing.

### delta (Validator Agent) — on wake
1. Read this file §3c for the exact routine and the ledger-status convention.
2. Scan `instruction.md` for entries marked `Status: Task Complete` — that's the work queue. If none,
   report "nothing pending validation."
3. For each: read the entry + the linked `docs/phase-N-*/PRD.md` + `ARCHITECTURE.md` it should conform to.
4. Run `npm run typecheck`, `npm run build`, and the test suite.
5. Check the diff for architecture/PRD conformance (field-resolution strategy, skip-don't-guess invariant,
   permission/PII rules) — flag deviation, don't silently fix it.
6. Update the entry's `Status:` line to `Delta Verified ✅` (with a one-line confirmation) or
   `Delta Rejected ❌` (with the specific failure(s)). Never touch the work-item description itself.
7. Notify alpha of the outcome (for archiving if verified, or just visibility if rejected — charlie owns
   the fix).

---

## 5. Who reads what

| Instance | Must read |
|----------|-----------|
| **alpha** | this file · `goal.md` · `docs/phase-*-*/*` · `instruction.md` (authors it) · `archive_instructions.md` (authors moves into it) |
| **bravo** | this file (esp. §3, §3a) · `CLAUDE.md` · `.claude/rules/*` — **does not author `instruction.md`** |
| **charlie** | this file (esp. §3b, §3c) · `instruction.md` · `docs/phase-*-*/*` · `.claude/rules/*` |
| **delta** | this file (esp. §3c) · `instruction.md` (reads + updates `Status:` lines only) · `docs/phase-*-*/*` |

---

## 6. Decision Log

Locked calls. charlie builds to these; y may override any line (alpha then updates it).

| # | Decision | Made by | Date | Rationale |
|---|----------|---------|------|-----------|
| **D0** | Lead has authority over the other instances; **only the lead tasks charlie**; scaffolding instance feeds facts to the lead. | y → lead | 2026-06-23 | Single source of tasking prevents conflicting direction to charlie. |
| **D1** | **Resume input v1 = plain-text paste** into the popup → `parseResume(text)`. **PDF upload (popup extracts text via PDF.js — REFERENCES §3) is the immediate fast-follow; DOCX after.** | alpha (then "bravo") | 2026-06-23 | Proves parsing + autofill without binary-handling complexity; keeps `parseResume()`'s existing text contract. |
| **D2** | **Parse in the popup.** No offscreen document for v1; defer the offscreen path until PDF/OCR justifies it. | alpha (then "bravo") | 2026-06-23 | v1 parses lightweight pasted text — popup-parse is sufficient (ARCHITECTURE §3). |
| **D3** | **Workday = best-effort only** for Phase 1. Greenhouse + Lever are the must-work tier; Workday fills the contact block via the native-setter technique if it lands; no multi-step wizard automation. | alpha (then "bravo") | 2026-06-23 | Full Workday support is a large effort sink; out of MVP scope (PRD §3.2 N2). |
| **D4** | **Rename:** lead/research instance is now **alpha** (was "bravo"); scaffolding instance is now **bravo** (was "alpha"). charlie unchanged. | y | 2026-06-24 | y's naming preference; no role/responsibility change, names only. |
| **D5** | **Staggered deployment (§3a):** for any *new* phase, alpha must research and lock the blueprint (PRD/ARCHITECTURE/REFERENCES) **before** bravo scaffolds it; alpha explicitly triggers bravo. Simultaneous spawn on a new phase is disallowed. Maintenance on an already-locked phase is exempt. | y → alpha | 2026-06-24 | Prevents alpha's architectural conclusions from conflicting with boilerplate bravo already scaffolded under a different assumption. |
| **D6** | **Context rotation (§3b):** `archive_instructions.md` holds completed sprint instructions; alpha moves verified-complete items out of `instruction.md` into it, leaving a pointer. `instruction.md` stays scoped to the active sprint only. | y → alpha | 2026-06-24 | Keeps charlie's context window from filling with stale, completed work as the project grows across phases. |
| **D7** | **Agent delta added (§3c):** validator instance, wakes on charlie's `Status: Task Complete` ledger entries, runs build/tests/architecture-conformance check, routes failures back to charlie via `Status: Delta Rejected ❌`. | y → alpha | 2026-06-24 | Automated feedback loop catches syntax/lint/architecture deviations before manual (y's) review. |

---

## 7. Maintenance

- alpha keeps this file and `instruction.md` current. When a decision changes, update §6 *and* the affected
  line in `instruction.md` in the same pass, so they never drift.
- New phases: alpha researches and locks a bundle under `docs/phase-N-*/` **before** triggering bravo
  (§3a); only after scaffold is green does alpha extend `instruction.md` for charlie.
- Completed work: alpha moves `Delta Verified ✅` items from `instruction.md` to `archive_instructions.md`
  (§3b), keeping the active ledger lean.
