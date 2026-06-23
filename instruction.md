# Instruction: Build goal.md (jobhunter Phase 1 — feature logic)

> **Owned & directed by alpha (lead, Deep Research Agent).** Scaffold facts originate from **bravo**
> (Scaffolding Agent), but **charlie's tasking comes from alpha** — bravo does not author charlie's work.
> See [`TEAM.md`](TEAM.md) for the authority model, the staggered-deployment rule (§3a), the
> `archive_instructions.md` context-rotation rule (§3b), and the Decision Log (§6). The harness and project
> skeleton are done and verified. Charlie's job: implement the real feature logic inside that scaffold — not
> redesign it.
>
> **Ledger convention (read this — it's how delta works):** each work item below should carry a
> `Status:` line. charlie sets it to `Task Complete` when done — that wakes **delta** (validator), which
> runs build/tests/architecture-conformance and sets it to `Delta Verified ✅` or `Delta Rejected ❌`
> (with findings). On rejection, charlie fixes and re-marks `Task Complete`. On verification, **alpha**
> moves the item to [`archive_instructions.md`](archive_instructions.md), keeping this file scoped to the
> active sprint only (`TEAM.md` §3b). See `TEAM.md` §3c for delta's full routine.

## Context

`goal.md` (repo root) defines Phase 1: a TypeScript Manifest V3 Chrome extension that extracts structured resume data (contact/education/experience) and autofills SWE/SDE job-application fields, **leaving fields blank when data can't be found** (never fabricate).

The repo is already scaffolded the **ECC way** ([affaan-m/ECC](https://github.com/affaan-m/ECC)):
- `.claude/agents/` — 8 subagents with model + scoped tools baked into their frontmatter (haiku/sonnet/opus, per task type).
- `.claude/rules/` — layered cascade: `common/` → `typescript/` → `chrome-extension/`. Specific overrides general. **Read `.claude/rules/common/agents.md` first** — it is the delegation/escalation policy.
- `CLAUDE.md` (root) — project summary, commands, delegation table.
- Extension skeleton — builds and typechecks clean today: `npm run typecheck` and `npm run build` both pass, `dist/` matches `manifest.json`.

**Do not re-scaffold.** Everything below builds *inside* the existing structure.

## Research inputs (from alpha — read this before the work items)

**alpha** (Deep Research Agent, lead) has produced a grounded research bundle in
[`docs/phase-1-resume-autofill/`](docs/phase-1-resume-autofill/). It is sourced from official Chrome docs,
MDN, PDF.js, and a *working* open-source autofill extension. **Treat it as the design input for Work Items
1 and 2** — it already contains the architectural decisions those items would otherwise route to the
`architect` (opus) agent. Read it first; escalate to `architect` only for gaps it genuinely doesn't cover.

| Bundle doc | Use it for |
|------------|------------|
| [`PRD.md`](docs/phase-1-resume-autofill/PRD.md) | Requirements + acceptance criteria, the **canonical-field ↔ real-ATS mapping table (§7)**, KPIs, risk matrix, build sequence, open questions. |
| [`ARCHITECTURE.md`](docs/phase-1-resume-autofill/ARCHITECTURE.md) | 9 Mermaid diagrams. Esp. **§7 field-resolution flowchart** (the resolver logic), §3 where-parsing-runs, §5 autofill sequence, §8 ATS-detection flow, §6 `ResumeData` model. |
| [`REFERENCES.md`](docs/phase-1-resume-autofill/REFERENCES.md) | Verbatim documentation clips: **real Greenhouse/Lever selector names (§6)**, the **React native-setter technique (§7)**, PDF.js `getTextContent` (§3), `autocomplete` tokens (§5). |

### How the research maps onto your work items
- **Work Item 1 (resume parsing):** PRD §6 (FR-2) is the heuristic extraction spec — email/phone/link/name
  regex + heading-based section segmentation. REFERENCES §3 is the PDF.js text-extraction path **if** file
  handling is in scope (that's open question **Q1** below). ARCHITECTURE §6's `ResumeData` matches the
  existing `src/parser/types.ts` (every field optional ⇒ "absent → null/omit, never fabricate"). →
  You likely **don't need the opus `architect` design step** the original item suggests; alpha's PRD §6 +
  ARCHITECTURE §7 *are* that design. Go straight to `implementer` (sonnet).
- **Work Item 2 (ATS detection + selectors) — biggest unblock:** Populate the empty `SELECTORS` map in
  `atsSelectors.ts` **directly from PRD §7's table** (verified real field names; verbatim source in
  REFERENCES §6). `detectAts()` follows ARCHITECTURE §8 (host-first, DOM-second). The layered resolution
  order (per-ATS map → `autocomplete` token → `name`/`id`/`type` → label text → **skip below confidence**)
  is ARCHITECTURE §7. alpha already pulled real DOM/field samples, so use `explorer` only to fill specific
  gaps, not to start from zero.

### Three concrete gaps alpha's research closes beyond the current stubs
> (Called "gaps," not "deltas," to avoid confusion with the **delta** validator agent — see `TEAM.md` §3c.)
1. **Native value setter for React/Workday (critical).** `autofiller.ts → applyFills()` already dispatches
   `input`/`change` events — but if it sets `el.value = …` directly, that **silently fails on Workday's
   React-controlled inputs.** Upgrade it to write through the *native* setter **before** dispatching. Exact
   code in REFERENCES §7: `Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el, v)`
   then dispatch bubbling `input` **and** `change`. Use the `HTMLTextAreaElement` / `HTMLSelectElement`
   prototype variants for those element types. This is the difference between supporting 2 ATSs and 3.
2. **Name asymmetry.** Greenhouse splits `job_application[first_name]` / `[last_name]`; Lever uses a single
   `name`. Your field-mapper must **compose** (`first + " " + last`) or **split** per detected ATS (PRD §7 note).
3. **Label-based resolution for unstable fields.** Greenhouse custom questions
   (`job_application[answers_attributes][0|1][text_value]`) are **positional and not stable** across
   postings — resolve them by label text, not index. The real `urls[Github]` / `urls[Github ]` /
   `urls[GitHub]` variants (note trailing space + capital H) are the canonical reason for fuzzy matching,
   not hardcoded paths (REFERENCES §6).

### Reconciliations (so the research doesn't contradict the scaffold)
- alpha's ARCHITECTURE labels the in-page logic a **"content script" context**. In *this* scaffold that
  logic is **injected via `chrome.scripting.executeScript`** (background `AUTOFILL_ACTIVE_TAB`), not a
  static manifest content script. Same code, different injection — **do not add a `content_scripts` block
  to `manifest.json`.**
- alpha's PRD recommends parse-in-popup (offscreen as a later upgrade). The scaffold's `parseResume()`
  already takes **text**, so parse-in-popup is consistent. Whether the popup *also* does PDF→text
  extraction is open question **Q1**.

### Decisions (locked by alpha) — build to these, don't re-litigate
These were open questions; alpha has made the calls so you're never blocked or guessing. They live in
[`TEAM.md`](TEAM.md) §6 Decision Log (D1–D3); y may override there and alpha will update this section.
1. **D1 — resume input, v1:** **Plain-text paste only.** The popup takes pasted resume text →
   `parseResume(text)`. **PDF upload (popup extracts text via PDF.js — REFERENCES §3) is the immediate
   fast-follow; DOCX after.** Keeps `parseResume()`'s existing text contract; defers binary handling.
2. **D2 — parse location:** **Popup-parse.** No offscreen document for v1 (pasted text is lightweight);
   defer the offscreen path until PDF/OCR justifies it (ARCHITECTURE §3).
3. **D3 — Workday scope:** **Best-effort only.** Greenhouse + Lever are the must-work tier; Workday = fill
   the contact block via the native-setter technique (gap 1 above) if it lands — no multi-step wizard automation.

**Start here (unblocked regardless):** Work Item 2 (selectors) and gap 1 (native-setter upgrade).
If anything in these decisions blocks you, raise it with alpha — **do not** take new direction from bravo.

## How to delegate (read this before writing code)

Model selection is **not a manual choice** — it's baked into each agent's frontmatter in `.claude/agents/`. When you invoke an agent via the Task/Agent tool, it runs on the model declared in its file, regardless of what model your own session is set to.

| Work | Agent | Model |
|------|-------|-------|
| Locate ATS DOM patterns, existing code, prior art | `explorer` | haiku |
| Single clear-scope file edit | `simple-editor` | haiku |
| README/comment updates | `doc-writer` | haiku |
| Multi-file feature build (default ~90% of this work) | `implementer` | sonnet |
| Reviewing your own diff before calling a task done | `code-reviewer` | sonnet |
| ATS selector strategy / resume-parsing architecture | `architect` | opus |
| Permission/CSP/PII audit of autofill or storage code | `security-reviewer` | opus |
| Cross-context bugs (background↔content message failures, race conditions) | `debugger` | opus |

Escalate to opus only when: sonnet's first attempt failed, the task spans 5+ files, it's an architectural decision, or it's security-critical. Otherwise default to `implementer` (sonnet). Launch independent agents in parallel (one message, multiple calls) — e.g. `explorer` scanning ATS markup while `architect` drafts selector strategy.

## What's already in place (don't rebuild)

```
src/
  parser/types.ts          ResumeData / ContactInfo / Education / Experience (all fields nullable)
  parser/resumeParser.ts   parseResume() — returns emptyResumeData() stub
  autofill/atsSelectors.ts SELECTORS map (empty) + detectAts() -> 'unknown' stub
  autofill/fieldMapper.ts  planFills() — already enforces skip-if-null via pushIfPresent()
  autofill/autofiller.ts   applyFills() — already implements skip-if-no-DOM-match + dispatches input/change events
  shared/messages.ts       Message union + isMessage() type guard (background<->content<->popup)
  background/index.ts      service worker: routes GET_RESUME_DATA, AUTOFILL_ACTIVE_TAB (uses chrome.scripting.executeScript, not a static content script)
  content/index.ts         requests resume data, calls planFills+applyFills, reports back
  popup/popup.ts           triggers AUTOFILL_ACTIVE_TAB, shows filled/skipped count
manifest.json               MV3, permissions: activeTab + storage + scripting (least-privilege; no <all_urls>)
```
The plumbing (messaging, skip-if-absent invariant, build) is wired and tested. **What's missing is the actual intelligence:** real parsing and real selectors.

## Work items (in build order)

### 1. Resume parsing — `src/parser/resumeParser.ts`
Status: In Progress
Replace the stub `parseResume()` with real extraction from resume text (assume plain text or text already extracted from PDF/DOCX upstream — confirm with y if file-format handling is in scope or assumed pre-extracted).
- Extract: full name, email, phone, location, LinkedIn/GitHub/portfolio URLs, education entries, experience entries.
- **Every field that can't be confidently extracted must be `null`**, not a best guess. This is the core product invariant — see `rules/common/testing.md` and `rules/typescript/testing.md` for the test expectations.
- **Suggested delegation:** send the extraction-strategy question (regex vs. NLP-lite vs. heuristic sectioning) to `architect` (opus) for a design — this is the one place in Phase 1 that's a genuine architectural call. Then `implementer` (sonnet) builds it.

### 2. ATS detection + selectors — `src/autofill/atsSelectors.ts`
Status: In Progress
- `detectAts()`: detect Greenhouse/Lever/Workday by hostname and/or DOM signature (currently always returns `'unknown'`).
- `SELECTORS`: populate per-platform selector arrays per `FieldKey`, following the resilience strategy already documented in `.claude/rules/chrome-extension/patterns.md` — stable attributes (`name`/`autocomplete`/`aria-label`/`type`) first, then label-text association, then heuristic fallback. Don't hardcode brittle full CSS paths.
- **Suggested delegation:** `explorer` (haiku) to pull real DOM samples/structure notes for each ATS (you'll need to inspect actual job-application pages or fixtures); `architect` (opus) to design the selector-resolution strategy once per ATS quirks are known; `implementer` (sonnet) to encode it.

### 3. Tests
Status: In Progress
Per `.claude/rules/common/testing.md` / `.claude/rules/typescript/testing.md`:
- Parser: representative resume inputs → correct fields populated, missing sections → `null`/empty, never fabricated.
- Field mapper: confirm unmapped/missing fields are skipped, not blank-stringed.
- Add a test runner (Vitest recommended — not yet in `package.json`, add it) with jsdom for DOM-dependent tests.

### 4. Resume input path (popup)
Status: In Progress
`src/popup/popup.ts` currently only triggers autofill — it has no way to load resume data into `chrome.storage.local` (the key `resumeData` background already reads). Add an upload/paste UI in the popup that calls `parseResume()` and stores the result. Keep it minimal — this is plumbing, not parsing logic, so `implementer` (sonnet) is sufficient; no need for `simple-editor`/haiku since it touches the message contract.

### 5. Review pass
Status: In Progress
Before marking any item above `Task Complete`: run `code-reviewer` (sonnet) on the diff, and
`security-reviewer` (opus) specifically on anything touching `chrome.storage`, DOM writes, or permissions —
per `.claude/rules/chrome-extension/security.md` (no PII leaves the device, no `innerHTML` from untrusted
content). This is charlie's own pre-check; **delta** (see `TEAM.md` §3c) runs afterward as the automated
project-level gate once an item is marked `Task Complete` — it checks build/tests/architecture conformance,
not a substitute for these subagent reviews.

## Verification (must pass before calling Phase 1 done)

1. `npm run typecheck` — clean.
2. New test suite passes (parser + field-mapper invariants, including the "absent → skipped, never fabricated" cases).
3. `npm run build` — clean, `dist/` unchanged in shape.
4. Manual: load `dist/` unpacked at `chrome://extensions`, paste/upload a sample resume via the popup, open a real or fixture Greenhouse/Lever/Workday application page, click Autofill, confirm: populated fields match the resume, fields with no resume data are left untouched (not blanked-with-wrong-value), and the popup reports a sane filled/skipped count.
5. `security-reviewer` sign-off on storage/DOM/permission handling.

## Boundaries

- Don't change `.claude/agents/`, `.claude/rules/`, `manifest.json` permissions, or the build pipeline (`build.mjs`, `tsconfig.json`) without flagging it to y first — those are the scaffold bravo and y agreed on.
- Don't add a backend/server component — Phase 1 per `goal.md` is local-only (background service worker + content script + popup), and `rules/chrome-extension/security.md` says resume data stays local unless y says otherwise.
- Don't mark an item `Task Complete` and then immediately move on without waiting — delta needs the
  `instruction.md` ledger in a stable state to validate it. If you must keep working on something unrelated
  while delta runs, that's fine; just don't edit the *same* item's status further until delta resolves it.
