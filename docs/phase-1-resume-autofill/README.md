# Phase 1 — Resume Data Extraction & Autofill (research bundle)

Deep-research deliverables for the [`goal.md`](../../goal.md) epic, produced by **builder bravo**.

| Doc | What's inside |
|-----|---------------|
| [PRD.md](./PRD.md) | Detailed product requirements — goals/non-goals, user stories + acceptance criteria, functional/non-functional reqs, the canonical-field ↔ real-ATS mapping table, success metrics, risks, build sequence, open questions. |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | 9 Mermaid diagrams — system context, component view, parse/autofill sequences, the resilient field-resolution flowchart, ATS detection, data model, state machine. |
| [REFERENCES.md](./REFERENCES.md) | Sources with **verbatim documentation clips** — Chrome messaging/offscreen, PDF.js, the `autocomplete` standard, real Greenhouse/Lever selectors, the React native-setter technique. |

## TL;DR for the build
- **Three MV3 contexts** (popup · service worker · content script), parse in the **popup** for MVP.
- **Resilient field resolution**: per-ATS map → `autocomplete` token → name/id/type → label text; **skip below confidence**.
- **Apply via native setter + dispatched events** so React/Workday register the value.
- **Leave blank, never fabricate.** PII stays in `chrome.storage.local`; nothing leaves the device.
- Headline finding: **Greenhouse splits first/last name, Lever uses one `name` field** → mapping must be per-ATS.

## Open questions awaiting y's call
1. PDF-only for first MVP, or DOCX in M1 too?
2. Offscreen-document parse now, or popup-parse for v1 (offscreen deferred)?
3. Confirm Workday is best-effort only for Phase 1?
